"""
hf_pipeline.py — Free Hugging Face Model Service
=================================================
Integrates three free, locally-running HuggingFace models:

1. DETR (facebook/detr-resnet-50)
   - Real object/obstacle detection using a ResNet-50 Transformer
   - Detects: person, bicycle, car, motorcycle, bus, truck, cow, horse etc.
   - Auto-downloads ~170MB from HF Hub on first run, then cached locally.

2. Depth Anything V2 Small (depth-anything/Depth-Anything-V2-Small-hf)
   - Monocular depth estimation — real distance from a single camera frame
   - Replaces the bbox-height heuristic with an actual learned depth map.
   - Auto-downloads ~100MB on first run.

3. BLIP Image Captioning (Salesforce/blip-image-captioning-base)
   - Scene understanding — generates a natural language description of the
     railway scene for the Control Room display.
   - Auto-downloads ~900MB on first run.

Design pattern:
   All models load lazily in background daemon threads so startup is instant.
   Inference results are cached; callers get the latest cache immediately.
   A background inference thread runs DETR + Depth every ~3s, BLIP every ~10s.
   The real-time pipeline (DCP dehaze + HSV signal, 10 FPS) is NEVER blocked.
"""
import sys, site
for _sp in site.getusersitepackages() if isinstance(site.getusersitepackages(), list) else [site.getusersitepackages()]:
    if _sp not in sys.path:
        sys.path.insert(0, _sp)

import threading
import time
import logging
from typing import Optional

import cv2
import numpy as np

try:
    from PIL import Image as PILImage
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

logger = logging.getLogger(__name__)

# COCO label IDs that represent potential track hazards - refined to prevent background noise
TRACK_HAZARD_LABELS = {
    "person", "car", "motorcycle", "bus", "truck", "cow", "horse", "dog", "cat", "elephant"
}


class HFPipeline:
    """
    Thread-safe wrapper around three free Hugging Face models.
    All models load asynchronously in the background.
    """

    def __init__(self):
        # Model handles (None until loaded)
        self._detr   = None
        self._depth  = None
        self._blip   = None

        # Locks for thread-safe inference
        self._detr_lock  = threading.Lock()
        self._depth_lock = threading.Lock()
        self._blip_lock  = threading.Lock()

        # State tracking
        self._status = {
            "detr":  {"ready": False, "loading": True,  "error": None, "model": "hustvl/yolos-small"},
            "depth": {"ready": False, "loading": True,  "error": None, "model": "depth-anything/Depth-Anything-V2-Small-hf"},
            "blip":  {"ready": False, "loading": True,  "error": None, "model": "Salesforce/blip-image-captioning-base"},
        }

        # Cached inference results (updated by background thread)
        self._cache = {
            "obstacles":    [],          # DETR detections
            "distance_m":   None,        # Depth Anything distance
            "depth_map":    None,        # raw numpy depth array
            "scene_caption": "",         # BLIP caption
            "last_detr_ts":  0.0,
            "last_depth_ts": 0.0,
            "last_blip_ts":  0.0,
        }
        self._cache_lock = threading.Lock()

        # Kick off model loading in background daemon threads
        threading.Thread(target=self._load_detr,  daemon=True, name="hf-load-detr").start()
        threading.Thread(target=self._load_depth, daemon=True, name="hf-load-depth").start()
        threading.Thread(target=self._load_blip,  daemon=True, name="hf-load-blip").start()

    # ── Model loaders ──────────────────────────────────────────────────────

    def _load_detr(self):
        try:
            # yolos-small: YOLO-style detection via Vision Transformer
            # Fully compatible with transformers v5, ~130MB, no timm dependency
            logger.info("[HF] Loading YOLOS-Small (hustvl/yolos-small)...")
            from transformers import YolosImageProcessor, YolosForObjectDetection
            import torch
            self._detr_processor = YolosImageProcessor.from_pretrained("hustvl/yolos-small")
            self._detr_model = YolosForObjectDetection.from_pretrained("hustvl/yolos-small")
            self._detr_model.eval()
            self._status["detr"]["ready"]   = True
            self._status["detr"]["loading"] = False
            logger.info("[HF] YOLOS-Small ready.")
        except Exception as e:
            self._status["detr"]["loading"] = False
            self._status["detr"]["error"]   = str(e)
            logger.error(f"[HF] DETR load failed: {e}")

    def _load_depth(self):
        try:
            logger.info("[HF] Loading Depth Anything V2 Small...")
            from transformers import pipeline
            self._depth = pipeline(
                "depth-estimation",
                model="depth-anything/Depth-Anything-V2-Small-hf",
                device=-1,
                trust_remote_code=False,
            )
            self._status["depth"]["ready"]   = True
            self._status["depth"]["loading"] = False
            logger.info("[HF] Depth Anything V2 ready.")
        except Exception as e:
            self._status["depth"]["loading"] = False
            self._status["depth"]["error"]   = str(e)
            logger.error(f"[HF] Depth Anything load failed: {e}")

    def _load_blip(self):
        try:
            logger.info("[HF] Loading BLIP image captioning (Salesforce/blip-image-captioning-base)...")
            from transformers import BlipProcessor, BlipForConditionalGeneration
            self._blip_processor = BlipProcessor.from_pretrained("Salesforce/blip-image-captioning-base")
            self._blip_model = BlipForConditionalGeneration.from_pretrained("Salesforce/blip-image-captioning-base")
            self._blip_model.eval()
            self._status["blip"]["ready"]   = True
            self._status["blip"]["loading"] = False
            logger.info("[HF] BLIP ready.")
        except Exception as e:
            self._status["blip"]["loading"] = False
            self._status["blip"]["error"]   = str(e)
            logger.error(f"[HF] BLIP load failed: {e}")

    # ── Helpers ────────────────────────────────────────────────────────────

    @staticmethod
    def _bgr_to_pil(frame: np.ndarray, max_w: int = 640):
        if not PIL_AVAILABLE:
            raise RuntimeError("Pillow not installed.")
        h, w = frame.shape[:2]
        if w > max_w:
            frame = cv2.resize(frame, (max_w, int(h * max_w / w)))
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        return PILImage.fromarray(rgb)

    # ── Per-model inference (blocking, meant to be called from threads) ────

    def run_detr(self, frame: np.ndarray, threshold: float = 0.5) -> list:
        """
        Run YOLOS-Small object detection on frame.
        Returns list of obstacle dicts: {label, confidence, bbox [x,y,w,h], source}.
        """
        if not self._status["detr"]["ready"]:
            return []
        try:
            import torch
            with self._detr_lock:
                pil_img = self._bgr_to_pil(frame)
                inputs  = self._detr_processor(images=pil_img, return_tensors="pt")
                with torch.no_grad():
                    outputs = self._detr_model(**inputs)
                target_sizes = torch.tensor([pil_img.size[::-1]])
                results = self._detr_processor.post_process_object_detection(
                    outputs, threshold=threshold, target_sizes=target_sizes
                )[0]

            obstacles = []
            for score, label_id, box in zip(
                results["scores"], results["labels"], results["boxes"]
            ):
                lbl = self._detr_model.config.id2label[label_id.item()].lower()
                if any(h in lbl for h in TRACK_HAZARD_LABELS):
                    x1, y1, x2, y2 = [int(v) for v in box.tolist()]
                    obstacles.append({
                        "label":       self._detr_model.config.id2label[label_id.item()],
                        "confidence":  round(float(score), 3),
                        "bbox":        [x1, y1, x2 - x1, y2 - y1],
                        "source":      "YOLOS-Small",
                        "distance_m":  None,
                        "voice_alert": f"Warning: {self._detr_model.config.id2label[label_id.item()]} detected on track.",
                    })
            return obstacles
        except Exception as e:
            logger.error(f"[HF] YOLOS inference error: {e}")
            return []

    def run_depth(self, frame: np.ndarray, bbox: Optional[list] = None) -> tuple:
        """
        Run Depth Anything V2 on frame.
        Returns (distance_m: float | None, depth_map: np.ndarray | None).
        Higher depth values = closer to camera in this model.
        """
        if not self._status["depth"]["ready"] or self._depth is None:
            return None, None
        try:
            with self._depth_lock:
                pil_img = self._bgr_to_pil(frame, max_w=512)
                result  = self._depth(pil_img)

            # Depth map is a PIL Image; convert to numpy
            depth_pil = result.get("depth") or result.get("predicted_depth")
            if depth_pil is None:
                return None, None

            depth_np = np.array(depth_pil, dtype=np.float32)
            max_val  = float(depth_np.max()) or 1.0

            # Select region of interest
            if bbox and len(bbox) == 4:
                x, y, w, h = bbox
                # Clamp to image bounds
                h_img, w_img = depth_np.shape[:2]
                x = max(0, min(x, w_img - 1))
                y = max(0, min(y, h_img - 1))
                w = max(1, min(w, w_img - x))
                h = max(1, min(h, h_img - y))
                region = depth_np[y:y+h, x:x+w]
            else:
                # Lower-center region (track area)
                hh, ww = depth_np.shape[:2]
                region = depth_np[hh//2:, ww//4:3*ww//4]

            if region.size == 0:
                return None, depth_np

            mean_norm = float(region.mean()) / max_val   # [0, 1], higher = closer

            # Map to metres: [1.0 → 5m] to [0.0 → 600m]
            distance_m = round(5.0 + (1.0 - mean_norm) * 595.0, 1)
            distance_m = max(5.0, min(600.0, distance_m))
            return distance_m, depth_np

        except Exception as e:
            logger.error(f"[HF] Depth inference error: {e}")
            return None, None

    def run_blip(self, frame: np.ndarray) -> str:
        """
        Run BLIP image captioning. Returns a descriptive sentence or ''.
        """
        if not self._status["blip"]["ready"]:
            return ""
        try:
            import torch
            with self._blip_lock:
                pil_img = self._bgr_to_pil(frame, max_w=384)
                inputs  = self._blip_processor(pil_img, return_tensors="pt")
                with torch.no_grad():
                    out = self._blip_model.generate(**inputs, max_new_tokens=50)
                caption = self._blip_processor.decode(out[0], skip_special_tokens=True)
            return caption.strip()
        except Exception as e:
            logger.error(f"[HF] BLIP inference error: {e}")
            return ""

    # ── Background inference scheduler ────────────────────────────────────

    def run_inference_background(self, frame: np.ndarray,
                                  detr_interval: float = 0.5,
                                  depth_interval: float = 0.5,
                                  blip_interval:  float = 6.0):
        """
        Non-blocking entry point called from the WebSocket loop.
        Schedules HF inference in daemon threads if enough time has elapsed.
        Updates self._cache; real-time loop reads from cache.
        """
        now = time.monotonic()

        # DETR
        if (now - self._cache["last_detr_ts"]) >= detr_interval:
            frame_copy = frame.copy()
            def _detr():
                obstacles = self.run_detr(frame_copy)
                with self._cache_lock:
                    self._cache["obstacles"]   = obstacles
                    self._cache["last_detr_ts"] = time.monotonic()
            threading.Thread(target=_detr, daemon=True).start()

        # Depth
        if (now - self._cache["last_depth_ts"]) >= depth_interval:
            frame_copy = frame.copy()
            def _depth():
                dist, dmap = self.run_depth(frame_copy)
                with self._cache_lock:
                    self._cache["distance_m"]   = dist
                    self._cache["depth_map"]     = dmap
                    self._cache["last_depth_ts"] = time.monotonic()
            threading.Thread(target=_depth, daemon=True).start()

        # BLIP
        if (now - self._cache["last_blip_ts"]) >= blip_interval:
            frame_copy = frame.copy()
            def _blip():
                caption = self.run_blip(frame_copy)
                with self._cache_lock:
                    self._cache["scene_caption"] = caption
                    self._cache["last_blip_ts"]  = time.monotonic()
            threading.Thread(target=_blip, daemon=True).start()

    def get_cached_results(self) -> dict:
        """Thread-safe snapshot of the latest inference cache."""
        with self._cache_lock:
            return dict(self._cache)

    def get_status(self) -> dict:
        """Returns model loading/readiness status for /api/hf-status."""
        return dict(self._status)


# Singleton — one shared pipeline across all requests
hf_pipeline = HFPipeline()
