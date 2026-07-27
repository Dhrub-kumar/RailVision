"""
routes.py — FastAPI REST + WebSocket routes
===========================================
REST endpoints (unchanged API shape):
  GET  /api/health
  POST /api/upload
  POST /api/process
  POST /api/analyze
  GET  /api/history
  GET  /api/dashboard
  GET  /api/simulate
  GET  /api/sample-video
  GET  /api/sample-list
  GET  /api/hf-status         ← NEW: HF model loading status

NEW WebSocket:
  WS   /api/ws/live           ← Real-time telemetry stream at ~10 FPS
       ?source=<filename>|test_pattern|webcam
       &fog=0-100             synthetic fog intensity %
"""

import os
import cv2
import base64
import json
import asyncio
import time
import numpy as np
from fastapi import APIRouter, UploadFile, File, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from backend.config import VIDEOS_DIR, RESULTS_DIR
from backend.services.cv_engine      import AIFogRemovalEngine
from backend.services.object_detector import SignalAndObstacleDetector
from backend.services.gemini_service  import GeminiReasoningEngine
from backend.services.hf_pipeline     import hf_pipeline
from backend.database.db             import log_detection, get_history, get_dashboard_stats
from backend.utils.video_gen         import generate_synthetic_foggy_railway_video

router  = APIRouter(prefix="/api")

dehazer  = AIFogRemovalEngine()
detector = SignalAndObstacleDetector()
gemini   = GeminiReasoningEngine()

FRAME_FPS      = 10
FRAME_INTERVAL = 1.0 / FRAME_FPS
MAX_WIDTH      = 640

# ── Pydantic models ───────────────────────────────────────────────────────────

class FrameProcessRequest(BaseModel):
    image_b64:    Optional[str]   = None
    video_name:   Optional[str]   = "sample_foggy_railway.mp4"
    current_speed: Optional[float] = 68.5
    fog_intensity: Optional[float] = 0.0   # 0-100%

class AnalyzeRequest(BaseModel):
    signal_status:      str
    obstacle_label:     str
    fog_density:        str
    distance_m:         float
    current_speed_kmh:  float
    track_condition:    Optional[str]   = "WET"
    train_weight_tons:  Optional[float] = 3000.0
    braking_distance_m: Optional[float] = 800.0
    signal_position:    Optional[str]   = "AHEAD_LEFT"

# ── Helpers ───────────────────────────────────────────────────────────────────

def _resize(frame: np.ndarray, max_w: int = MAX_WIDTH) -> np.ndarray:
    h, w = frame.shape[:2]
    if w <= max_w:
        return frame
    return cv2.resize(frame, (max_w, int(h * max_w / w)), interpolation=cv2.INTER_AREA)


def _encode_b64(frame: np.ndarray, quality: int = 78) -> str:
    ok, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        return ""
    return "data:image/jpeg;base64," + base64.b64encode(buf).decode("ascii")


def _list_samples() -> list[str]:
    exts = {".mp4", ".avi", ".mov", ".mkv", ".webm"}
    return sorted(p for p in os.listdir(VIDEOS_DIR) if os.path.splitext(p)[1].lower() in exts)


def _open_capture(source: str):
    """Return (cap, source_name) or (None, 'test_pattern') if unavailable."""
    if source == "test_pattern":
        return None, "test_pattern"
    if source == "webcam":
        cap = cv2.VideoCapture(0)
        if cap.isOpened():
            return cap, "webcam"
        return None, "test_pattern"
    # File
    path = os.path.join(VIDEOS_DIR, source)
    if not os.path.exists(path):
        generate_synthetic_foggy_railway_video()
        path = os.path.join(VIDEOS_DIR, "sample_foggy_railway.mp4")
    cap = cv2.VideoCapture(path)
    if cap.isOpened():
        return cap, source
    return None, "test_pattern"


def _generate_test_pattern(frame_idx: int) -> np.ndarray:
    """
    Built-in test pattern: cycling RED→YELLOW→GREEN signal + approaching obstacle.
    Proves the signal detector and DCP pipeline work without any external video.
    """
    W, H = 640, 360
    frame = np.full((H, W, 3), (28, 28, 38), dtype=np.uint8)
    # Sky + ground
    frame[:H//2, :] = (75, 65, 58)
    frame[H//2:, :] = (38, 48, 28)
    # Rails
    cx = W // 2
    vy = H // 3
    cv2.line(frame, (cx, vy), (80,  H), (100, 100, 90), 5)
    cv2.line(frame, (cx, vy), (560, H), (100, 100, 90), 5)
    # Signal post
    px, py = 520, 100
    cv2.rectangle(frame, (px, py), (px + 10, py + 100), (50, 50, 50), -1)
    cv2.rectangle(frame, (px - 8, py), (px + 18, py + 55), (20, 20, 20), -1)
    # Cycling signal light: RED(90f) → YELLOW(90f) → GREEN(90f)
    phase = (frame_idx // 90) % 3
    sig_colors = [(0, 0, 220), (0, 210, 210), (0, 200, 0)]
    cv2.circle(frame, (px + 5, py + 18), 12, sig_colors[phase], -1)
    # Approaching obstacle
    prog = (frame_idx % 120) / 120.0
    oh = int(20 + prog * 130)
    ow = int(oh * 0.65)
    ox = cx - ow // 2
    oy = H - oh - 10
    cv2.rectangle(frame, (ox, oy), (ox + ow, oy + oh), (60, 120, 200), -1)
    cv2.putText(frame, "OBSTACLE", (ox, oy - 5),
                cv2.FONT_HERSHEY_SIMPLEX, 0.38, (0, 80, 255), 1)
    # Light fog overlay
    fog = np.full_like(frame, 185)
    frame = cv2.addWeighted(frame, 0.55, fog, 0.45, 0)
    return frame


def _rule_based_speed(fog_density: str, fog_pct: float,
                      signal_state: str, distance_m: Optional[float],
                      has_obstacle: bool) -> dict:
    """
    Transparent rule-based speed recommender implementing the 4 strict requirements:
    1. Recommended speed set purely by fog density.
    2. Signal aspect determines movement guidelines (RED -> Stop, YELLOW -> Slowly Move, GREEN -> Permissible Speed).
    3. Alert integrates all details.
    4. Safety alert / emergency action only triggered when an obstacle is detected; otherwise normal clearance.
    """
    # 1. Base recommended speed strictly based on fog density
    if fog_pct > 70 or fog_density == "HIGH":
        fog_speed = 30
    elif fog_pct > 40 or fog_density == "MEDIUM":
        fog_speed = 50
    else:
        fog_speed = 80

    # 2. Signal behavior guidelines & Recommended speed as per situation
    signal_guideline = ""
    if signal_state == "RED":
        signal_guideline = "Stop"
        recommended_speed = 0
    elif signal_state == "YELLOW":
        signal_guideline = "Slowly Move"
        recommended_speed = min(fog_speed, 40)
    elif signal_state == "GREEN":
        signal_guideline = "Move as per permissible speed"
        recommended_speed = fog_speed
    else: # NONE or undefined signal
        signal_guideline = "Move as per permissible speed (No Signal)"
        recommended_speed = fog_speed

    rules = [
        f"Fog Limit: {fog_speed} km/h (Density: {fog_pct:.1f}%)",
        f"Signal: {signal_state} -> Recommended Speed: {recommended_speed} km/h ({signal_guideline})"
    ]

    # 3 & 4. Alerts and emergency recommended action: ONLY if obstacle detected
    if has_obstacle and distance_m is not None:
        alert = f"WARNING: OBSTACLE DETECTED at {distance_m:.1f}m! Signal: {signal_state}. Recommended Speed: {recommended_speed} km/h."
        action = f"EMERGENCY BRAKING IMMEDIATELY" if distance_m < 80 or recommended_speed == 0 else f"REDUCE SPEED AND PREPARE TO STOP"
    else:
        alert = "All Clear - No Obstacle Detected"
        action = f"PROCEED - Guideline: {signal_guideline} (Speed: {recommended_speed} km/h)"

    return {
        "safe_speed_kmh": recommended_speed,
        "rules_fired": rules,
        "alert": alert,
        "action": action
    }

# ── REST endpoints ────────────────────────────────────────────────────────────

@router.get("/health")
def health_check():
    return {
        "status": "online",
        "system": "AI-Based Smart Fog Vision & Signal Assistance System",
        "institution": "IIT Jammu Hackathon Prototype",
        "gemini_api_active": bool(gemini.api_key and gemini.model),
        "hf_models": hf_pipeline.get_status(),
    }


@router.get("/hf-status")
def hf_status():
    """HuggingFace model loading/readiness status."""
    return hf_pipeline.get_status()


@router.get("/sample-list")
def sample_list():
    return {"samples": _list_samples() or ["test_pattern"]}


@router.post("/upload")
async def upload_video(file: UploadFile = File(...)):
    try:
        file_location = os.path.join(VIDEOS_DIR, file.filename)
        with open(file_location, "wb") as buf:
            buf.write(await file.read())
        return {"filename": file.filename, "status": "uploaded", "path": file_location}
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/process")
async def process_frame(req: FrameProcessRequest):
    """
    Full pipeline: DCP Dehaze + HSV Signal Detection + DETR Obstacles
    + Depth Estimation + Gemini Safety Analysis → logged to SQLite.
    """
    try:
        if req.image_b64:
            encoded = req.image_b64.split(",")[-1]
            nparr  = np.frombuffer(base64.b64decode(encoded), np.uint8)
            frame  = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        else:
            video_path = os.path.join(VIDEOS_DIR, req.video_name or "sample_foggy_railway.mp4")
            if not os.path.exists(video_path):
                generate_synthetic_foggy_railway_video()
            cap = cv2.VideoCapture(video_path)
            ret, frame = cap.read()
            cap.release()
            if not ret or frame is None:
                from fastapi import HTTPException
                raise HTTPException(status_code=400, detail="Could not read video frame")

        frame = _resize(frame)

        # Optional synthetic fog
        if req.fog_intensity and req.fog_intensity > 0:
            frame = dehazer.synthesize_fog(frame, intensity=req.fog_intensity / 100.0)

        # DCP dehazing
        enhanced, fog_index, fog_density, fog_pct = dehazer.enhance_frame(frame)

        # Signal detection (HSV + HoughCircles)
        signals   = detector.detect_signals(enhanced)

        # Obstacle detection (DETR if ready, else edge-contour)
        hf_cache  = hf_pipeline.get_cached_results()
        obstacles = detector.detect_obstacles(enhanced, hf_cache=hf_cache)
        has_obstacle = len(obstacles) > 0
        primary_obstacle = obstacles[0] if has_obstacle else None

        primary_signal   = signals[0]
        estimated_dist   = None
        if has_obstacle:
            estimated_dist = primary_obstacle.get("distance_m", 85.5)
            # Use Depth Anything distance if available
            depth_dist = hf_cache.get("distance_m")
            if depth_dist is not None:
                estimated_dist = depth_dist

        # Speed recommendation & strictly obstacle-driven alerts
        speed_rec = _rule_based_speed(
            fog_density=fog_density,
            fog_pct=fog_pct,
            signal_state=primary_signal.get("status", "NONE"),
            distance_m=estimated_dist,
            has_obstacle=has_obstacle
        )

        # Calculate base visibility using Dark Channel Prior transmission mapping
        visibility_m = round(max(10.0, 50.0 + (1.0 - fog_index) * 450.0), 1)

        # Local pre-calculations for AI prompt context
        local_reason = gemini._local_reasoning(
            primary_signal["status"], 
            primary_obstacle["label"] if has_obstacle else "None",
            fog_density, 
            estimated_dist, 
            req.current_speed or 68.5, 
            "WET_FOGGY", 
            3500, 
            850.0,
            visibility_m,
            0.0, # initial prob
            0,   # initial risk
            92.0 # confidence
        )

        # Gemini safety analysis
        ai_rec = gemini.analyze_safety(
            signal_status=primary_signal["status"],
            obstacle_label=primary_obstacle["label"] if has_obstacle else "None",
            fog_density=fog_density,
            distance_m=estimated_dist if estimated_dist is not None else 999.0,
            current_speed_kmh=req.current_speed or 68.5,
            track_condition="WET_FOGGY",
            train_weight_tons=3500,
            braking_distance_m=850.0,
            signal_position="AHEAD_LEFT",
            visibility_m=visibility_m,
            collision_probability_pct=local_reason["collision_probability_pct"],
            risk_score=local_reason["risk_score"],
            system_confidence=92.0
        )

        # Annotate dehazed frame
        annotated = detector.process_and_draw(enhanced, signals, obstacles)

        _, orig_buf = cv2.imencode(".jpg", cv2.resize(frame, (640, 360)), [cv2.IMWRITE_JPEG_QUALITY, 78])
        _, enh_buf  = cv2.imencode(".jpg", cv2.resize(annotated, (640, 360)), [cv2.IMWRITE_JPEG_QUALITY, 78])
        orig_b64 = "data:image/jpeg;base64," + base64.b64encode(orig_buf).decode()
        enh_b64  = "data:image/jpeg;base64," + base64.b64encode(enh_buf).decode()

        # Log to SQLite
        log_detection(
            signal_status=primary_signal["status"],
            signal_conf=primary_signal["confidence"],
            obstacle_label=primary_obstacle["label"] if has_obstacle else "None",
            obstacle_conf=primary_obstacle["confidence"] if has_obstacle else 1.0,
            distance_m=estimated_dist if estimated_dist is not None else 0.0,
            fog_density=fog_density,
            fog_index=fog_index,
            risk_level=ai_rec["risk_level"],
            safe_speed=speed_rec["safe_speed_kmh"],
            action=speed_rec["action"],
            explanation=ai_rec["safety_explanation"],
            video_name=req.video_name or "webcam_stream",
        )

        return {
            "original_image_b64":  orig_b64,
            "enhanced_image_b64":  enh_b64,
            "fog_density":         fog_density,
            "fog_density_pct":     fog_pct,
            "fog_index":           fog_index,
            "signal":              primary_signal,
            "all_signals":         signals,
            "obstacle":            primary_obstacle,
            "all_obstacles":       obstacles,
            "estimated_distance_m": round(estimated_dist, 1) if estimated_dist is not None else None,
            "ai_analysis":         ai_rec,
            "safe_speed_kmh":      speed_rec["safe_speed_kmh"],
            "rules_fired":        speed_rec["rules_fired"],
            "alert":              speed_rec["alert"],
            "action":             speed_rec["action"],
            # HF extras
            "scene_caption":       hf_cache.get("scene_caption", ""),
            "hf_obstacles":        hf_cache.get("obstacles", []),
            "hf_status":           hf_pipeline.get_status(),
        }
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/analyze")
def analyze_telemetry(req: AnalyzeRequest):
    return gemini.analyze_safety(
        signal_status=req.signal_status,
        obstacle_label=req.obstacle_label,
        fog_density=req.fog_density,
        distance_m=req.distance_m,
        current_speed_kmh=req.current_speed_kmh,
        track_condition=req.track_condition,
        train_weight_tons=req.train_weight_tons,
        braking_distance_m=req.braking_distance_m,
        signal_position=req.signal_position,
    )


@router.get("/history")
def get_detection_history(limit: int = 50,
                          risk: Optional[str] = None,
                          search: Optional[str] = None):
    return get_history(limit=limit, risk_filter=risk, search_query=search)


@router.get("/dashboard")
def get_dashboard_data():
    return get_dashboard_stats()


@router.get("/simulate")
def get_telemetry_simulation():
    import random
    speed = round(random.uniform(55.0, 78.0), 1)
    v_ms  = speed / 3.6
    braking = round((v_ms ** 2) / (2 * 0.8), 1)
    return {
        "is_simulated":            True,
        "track_id":                "TRK-JAMMU-NORTH-402",
        "section":                 "Jammu Tawi - Udhampur Railway Line (Km 42.8)",
        "locomotive_number":       "WAP-7 #30281 (Northern Railway)",
        "current_speed_kmh":       speed,
        "calculated_braking_distance_m": braking,
        "gps": {
            "latitude":      round(32.7266 + random.uniform(-0.01, 0.01), 5),
            "longitude":     round(74.8570 + random.uniform(-0.01, 0.01), 5),
            "location_name": "IIT Jammu Railway Corridor, J&K",
        },
        "weather": {
            "ambient_temp_c":   6.5,
            "humidity_percent": 94,
            "visibility_m":     80.0,
            "condition":        "Dense Winter Fog",
        },
        "timestamp": datetime.now().isoformat(),
    }


@router.get("/sample-video")
def get_sample_video():
    filepath = os.path.join(VIDEOS_DIR, "sample_foggy_railway.mp4")
    if not os.path.exists(filepath):
        generate_synthetic_foggy_railway_video()
    return FileResponse(filepath, media_type="video/mp4", filename="sample_foggy_railway.mp4")


# ── WebSocket: real-time telemetry stream ─────────────────────────────────────

@router.websocket("/ws/live")
async def live_telemetry(websocket: WebSocket):
    """
    WebSocket endpoint — streams full telemetry JSON at ~10 FPS.
    Query params:
      source  = test_pattern | webcam | <filename>   (default: test_pattern)
      fog     = 0-100  synthetic fog intensity %      (default: 60)
    """
    await websocket.accept()

    params  = dict(websocket.query_params)
    source  = params.get("source", "test_pattern")
    fog_pct = float(params.get("fog", "60"))

    cap, source_name = _open_capture(source)
    use_test_pattern = (cap is None)
    frame_idx = 0

    try:
        while True:
            t0 = time.monotonic()

            # 1. Grab frame
            if use_test_pattern:
                raw = _generate_test_pattern(frame_idx)
            else:
                ret, raw = cap.read()
                if not ret:
                    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    ret, raw = cap.read()
                if not ret or raw is None:
                    await asyncio.sleep(0.1)
                    continue

            raw = _resize(raw)

            # 2. Synthetic fog
            if fog_pct > 0:
                fogged = dehazer.synthesize_fog(raw, intensity=fog_pct / 100.0)
            else:
                fogged = raw.copy()

            # 3. DCP dehazing
            enhanced, fog_index, fog_density, fog_density_pct = dehazer.enhance_frame(fogged)

            # 4. HSV signal detection
            signals   = detector.detect_signals(fogged)
            primary_signal = signals[0] if signals else {"status": "NONE", "label": "No Signal Detected", "confidence": 1.0, "bbox": [0,0,0,0], "color": "#6B7280"}

            # 5. Trigger HF inference (non-blocking, background threads)
            hf_pipeline.run_inference_background(fogged)
            hf_cache = hf_pipeline.get_cached_results()

            # 6. Obstacle detection
            obstacles = detector.detect_obstacles(fogged, hf_cache=hf_cache)
            has_obstacle = len(obstacles) > 0
            primary_obs = obstacles[0] if has_obstacle else None

            # 7. Distance: prefer Depth Anything, else bbox heuristic
            depth_dist   = hf_cache.get("distance_m")
            estimated_dist = None
            if has_obstacle:
                estimated_dist = depth_dist if depth_dist is not None else primary_obs.get("distance_m", 85.5)

            # 8. Transparent speed recommendation & strictly obstacle-driven alert
            speed_rec = _rule_based_speed(
                fog_density=fog_density,
                fog_pct=fog_density_pct,
                signal_state=primary_signal.get("status", "NONE"),
                distance_m=estimated_dist,
                has_obstacle=has_obstacle
            )

            # Calculate base visibility using Dark Channel Prior transmission mapping
            visibility_m = round(max(10.0, 50.0 + (1.0 - fog_index) * 450.0), 1)

            # Local pre-calculations for AI decision output
            local_reason = gemini._local_reasoning(
                primary_signal["status"], 
                primary_obs["label"] if has_obstacle else "None",
                fog_density, 
                estimated_dist, 
                68.5, # default speed
                "WET_FOGGY", 
                3500, 
                850.0,
                visibility_m,
                0.0, # initial prob
                0,   # initial risk
                92.0 # confidence
            )

            # 9. Annotate dehazed frame
            annotated = detector.process_and_draw(enhanced, signals, obstacles)

            # 10. Encode frames
            raw_b64 = _encode_b64(fogged)
            enh_b64 = _encode_b64(annotated)

            # 11. Assemble packet
            packet = {
                "timestamp":          datetime.now().isoformat(timespec="milliseconds"),
                "source":             source_name,
                "frame_idx":          frame_idx,
                # Telemetry
                "fog_density":        fog_density,
                "fog_density_pct":    fog_density_pct,
                "fog_index":          fog_index,
                "signal":             primary_signal,
                "all_signals":        signals,
                "obstacle":           primary_obs,
                "all_obstacles":      obstacles,
                "estimated_distance_m": round(estimated_dist, 1) if estimated_dist is not None else None,
                "depth_source":       "Depth-Anything-V2" if (depth_dist and has_obstacle) else "Heuristic",
                "visibility_m":       visibility_m,
                "collision_probability_pct": local_reason["collision_probability_pct"],
                "risk_score":          local_reason["risk_score"],
                "ai_confidence":       local_reason["ai_confidence"],
                "ai_explanation":      local_reason["safety_explanation"],
                "action":              local_reason["recommended_action"],
                # Speed
                "safe_speed_kmh":     speed_rec["safe_speed_kmh"],
                "rules_fired":        speed_rec["rules_fired"],
                "alert":              speed_rec["alert"],
                # HF extras
                "scene_caption":      hf_cache.get("scene_caption", ""),
                "hf_obstacles":       hf_cache.get("obstacles", []),
                "hf_status":          hf_pipeline.get_status(),
                # Images
                "original_image_b64": raw_b64,
                "enhanced_image_b64": enh_b64,
            }

            await websocket.send_text(json.dumps(packet))
            frame_idx += 1

            # Maintain target FPS
            elapsed = time.monotonic() - t0
            await asyncio.sleep(max(0.0, FRAME_INTERVAL - elapsed))

    except WebSocketDisconnect:
        pass
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"WS error: {e}", exc_info=True)
    finally:
        if cap:
            cap.release()
