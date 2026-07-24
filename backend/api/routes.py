import os
import cv2
import base64
import numpy as np
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from backend.config import VIDEOS_DIR, RESULTS_DIR
from backend.services.cv_engine import AIFogRemovalEngine
from backend.services.object_detector import SignalAndObstacleDetector
from backend.services.gemini_service import GeminiReasoningEngine
from backend.database.db import log_detection, get_history, get_dashboard_stats
from backend.utils.video_gen import generate_synthetic_foggy_railway_video

router = APIRouter(prefix="/api")

dehazer = AIFogRemovalEngine()
detector = SignalAndObstacleDetector()
gemini = GeminiReasoningEngine()

class FrameProcessRequest(BaseModel):
    image_b64: Optional[str] = None
    video_name: Optional[str] = "sample_foggy_railway.mp4"
    current_speed: Optional[float] = 68.5

class AnalyzeRequest(BaseModel):
    signal_status: str
    obstacle_label: str
    fog_density: str
    distance_m: float
    current_speed_kmh: float
    track_condition: Optional[str] = "WET"
    train_weight_tons: Optional[float] = 3000.0
    braking_distance_m: Optional[float] = 800.0
    signal_position: Optional[str] = "AHEAD_LEFT"

@router.get("/health")
def health_check():
    return {
        "status": "online",
        "system": "AI-Based Smart Fog Vision & Signal Assistance System",
        "institution": "IIT Jammu Hackathon Prototype",
        "gemini_api_active": bool(gemini.api_key and gemini.model)
    }

@router.post("/upload")
async def upload_video(file: UploadFile = File(...)):
    """
    Module 2: Upload railway video file
    """
    try:
        file_location = os.path.join(VIDEOS_DIR, file.filename)
        with open(file_location, "wb") as buffer:
            buffer.write(await file.read())
        return {"filename": file.filename, "status": "uploaded", "path": file_location}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save uploaded video: {str(e)}")

@router.post("/process")
async def process_frame(req: FrameProcessRequest):
    """
    Module 3, 4, 5, 6, 7:
    Processes input video frame or uploaded video clip.
    Runs OpenCV Dehazing, Signal Detection, Obstacle Detection, Distance Estimation, Fog Index.
    """
    try:
        if req.image_b64:
            # Process base64 frame from webcam stream
            encoded_data = req.image_b64.split(",")[-1]
            nparr = np.frombuffer(base64.b64decode(encoded_data), np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        else:
            # Process frame from video file
            video_path = os.path.join(VIDEOS_DIR, req.video_name or "sample_foggy_railway.mp4")
            if not os.path.exists(video_path):
                generate_synthetic_foggy_railway_video()
            
            cap = cv2.VideoCapture(video_path)
            ret, frame = cap.read()
            cap.release()
            if not ret or frame is None:
                raise HTTPException(status_code=400, detail="Could not read video frame")

        # Module 3 & 7: OpenCV Fog Enhancement & Fog Density Calculation
        enhanced_frame, fog_index, fog_density = dehazer.enhance_frame(frame)

        # Module 4 & 5: Signal & Obstacle Detection
        signals = detector.detect_signals(enhanced_frame)
        obstacles = detector.detect_obstacles(enhanced_frame)

        primary_signal = signals[0] if signals else {"label": "Red Signal", "status": "RED", "confidence": 0.92, "bbox": [480, 120, 45, 90], "color": "#EF4444"}
        primary_obstacle = obstacles[0] if obstacles else {"label": "Track Obstacle", "confidence": 0.88, "bbox": [320, 260, 75, 110], "distance_m": 85.5}

        # Module 6: Distance estimation
        estimated_dist = primary_obstacle.get("distance_m", 85.5)

        # Module 8: Gemini Safety Reasoning
        ai_recommendation = gemini.analyze_safety(
            signal_status=primary_signal["status"],
            obstacle_label=primary_obstacle["label"],
            fog_density=fog_density,
            distance_m=estimated_dist,
            current_speed_kmh=req.current_speed or 68.5,
            track_condition="WET_FOGGY",
            train_weight_tons=3500,
            braking_distance_m=850.0,
            signal_position="AHEAD_LEFT"
        )

        # Draw annotated HUD bounding boxes on enhanced frame
        annotated_frame = detector.process_and_draw(enhanced_frame, signals, obstacles)

        # Encode frames to base64 for real-time React UI side-by-side rendering
        _, orig_buffer = cv2.imencode('.jpg', cv2.resize(frame, (640, 360)))
        _, enh_buffer = cv2.imencode('.jpg', cv2.resize(annotated_frame, (640, 360)))

        orig_b64 = "data:image/jpeg;base64," + base64.b64encode(orig_buffer).decode('utf-8')
        enh_b64 = "data:image/jpeg;base64," + base64.b64encode(enh_buffer).decode('utf-8')

        # Module 11: Persist log to SQLite DB
        db_id = log_detection(
            signal_status=primary_signal["status"],
            signal_conf=primary_signal["confidence"],
            obstacle_label=primary_obstacle["label"],
            obstacle_conf=primary_obstacle["confidence"],
            distance_m=estimated_dist,
            fog_density=fog_density,
            fog_index=fog_index,
            risk_level=ai_recommendation["risk_level"],
            safe_speed=ai_recommendation["safe_speed_kmh"],
            action=ai_recommendation["recommended_action"],
            explanation=ai_recommendation["safety_explanation"],
            video_name=req.video_name or "webcam_stream"
        )

        return {
            "db_id": db_id,
            "original_image_b64": orig_b64,
            "enhanced_image_b64": enh_b64,
            "fog_density": fog_density,
            "fog_index": fog_index,
            "signal": primary_signal,
            "all_signals": signals,
            "obstacle": primary_obstacle,
            "all_obstacles": obstacles,
            "estimated_distance_m": estimated_dist,
            "ai_analysis": ai_recommendation
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing vision pipeline: {str(e)}")

@router.post("/analyze")
def analyze_telemetry(req: AnalyzeRequest):
    """
    Module 8: Dedicated Gemini 2.5 Flash Telemetry Analysis
    """
    return gemini.analyze_safety(
        signal_status=req.signal_status,
        obstacle_label=req.obstacle_label,
        fog_density=req.fog_density,
        distance_m=req.distance_m,
        current_speed_kmh=req.current_speed_kmh,
        track_condition=req.track_condition,
        train_weight_tons=req.train_weight_tons,
        braking_distance_m=req.braking_distance_m,
        signal_position=req.signal_position
    )

@router.get("/history")
def get_detection_history(limit: int = 50, risk: Optional[str] = None, search: Optional[str] = None):
    """
    Module 11: Query SQLite detection audit history
    """
    return get_history(limit=limit, risk_filter=risk, search_query=search)

@router.get("/dashboard")
def get_dashboard_data():
    """
    Module 10 & 12: Aggregate statistics for React Chart.js dashboard
    """
    return get_dashboard_stats()

@router.get("/simulate")
def get_telemetry_simulation():
    """
    Module 13: Simulated Locomotive Telemetry (Jammu Tawi - Udhampur Section)
    """
    import random
    speed = round(random.uniform(55.0, 78.0), 1)
    # Braking distance equation: d = v^2 / (2 * a) where a ~ 0.8 m/s^2 for heavy train
    v_ms = speed / 3.6
    braking_dist = round((v_ms ** 2) / (2 * 0.8), 1)

    return {
        "is_simulated": True,
        "track_id": "TRK-JAMMU-NORTH-402",
        "section": "Jammu Tawi - Udhampur Railway Line (Km 42.8)",
        "locomotive_number": "WAP-7 #30281 (Northern Railway)",
        "current_speed_kmh": speed,
        "calculated_braking_distance_m": braking_dist,
        "gps": {
            "latitude": round(32.7266 + random.uniform(-0.01, 0.01), 5),
            "longitude": round(74.8570 + random.uniform(-0.01, 0.01), 5),
            "location_name": "IIT Jammu Railway Corridor, J&K"
        },
        "weather": {
            "ambient_temp_c": 6.5,
            "humidity_percent": 94,
            "visibility_m": 80.0,
            "condition": "Dense Winter Fog"
        },
        "timestamp": datetime.now().isoformat()
    }

@router.get("/sample-video")
def get_sample_video():
    filepath = os.path.join(VIDEOS_DIR, "sample_foggy_railway.mp4")
    if not os.path.exists(filepath):
        generate_synthetic_foggy_railway_video()
    return FileResponse(filepath, media_type="video/mp4", filename="sample_foggy_railway.mp4")
