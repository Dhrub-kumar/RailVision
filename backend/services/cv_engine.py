"""
cv_engine.py — AI Fog Removal Engine
=====================================
Upgraded to use the real Dark Channel Prior (He et al., CVPR 2009) algorithm.

Replaces the previous CLAHE/Gamma/Sharpen pipeline with:
  1. Dark Channel Prior dehazing (classical, CPU-fast, no training needed)
  2. Fog density derived from the transmission map mean — a real measurement
  3. Optional: atmospheric fog synthesis for demo mode

Also retains the CLAHE-based enhancement as a post-processing step to
improve visual clarity after dehazing.
"""

import cv2
import numpy as np

# ── Dark Channel Prior constants ──────────────────────────────────────────────
DCP_PATCH  = 15     # local neighbourhood size (px)
DCP_OMEGA  = 0.95   # haze reduction strength (keep a little for realism)
DCP_T0     = 0.10   # minimum transmission floor (avoid divide-by-zero)


class AIFogRemovalEngine:
    """
    Real Dark Channel Prior dehazing engine.
    Also provides fog synthesis and fog density measurement from the
    DCP transmission map (not a heuristic — a genuine image measurement).
    """

    # ── Dark Channel Prior ────────────────────────────────────────────────

    @staticmethod
    def _dark_channel(img_float: np.ndarray, patch: int = DCP_PATCH) -> np.ndarray:
        """
        Compute dark channel: per-pixel minimum over channels, then minimum
        over a (patch × patch) local window.
        img_float: H×W×3, float32 in [0, 1].
        Returns H×W float32 dark channel.
        """
        min_c = img_float.min(axis=2)                         # per-pixel channel min
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (patch, patch))
        return cv2.erode(min_c, kernel)                       # local patch min

    @staticmethod
    def _atmospheric_light(img_float: np.ndarray, dark: np.ndarray) -> np.ndarray:
        """
        Estimate atmospheric light A from the top 0.1% brightest dark-channel pixels.
        Returns shape (3,) float32 in [0, 1].
        """
        h, w = dark.shape
        n = max(1, int(h * w * 0.001))
        flat_d = dark.flatten()
        indices = np.argpartition(flat_d, -n)[-n:]
        flat_i = img_float.reshape(-1, 3)
        A = flat_i[indices].mean(axis=0)
        return np.clip(A, 1e-6, 1.0).astype(np.float32)

    def _dehaze_dcp(self, frame: np.ndarray) -> tuple:
        """
        Full Dark Channel Prior pipeline.

        Returns
        -------
        dehazed : H×W×3 uint8  — haze-removed image
        fog_pct : float in [0, 100] — fog density from transmission map
        t_map   : H×W float32 — refined transmission map
        """
        if frame is None or frame.size == 0:
            return frame, 0.0, None

        img = frame.astype(np.float32) / 255.0               # normalise

        # 1. Dark channel of raw image
        dark = self._dark_channel(img)

        # 2. Atmospheric light
        A = self._atmospheric_light(img, dark)                # shape (3,)

        # 3. Raw transmission estimate
        I_over_A = np.zeros_like(img)
        for c in range(3):
            I_over_A[:, :, c] = img[:, :, c] / max(float(A[c]), 1e-6)
        dark_over_A = self._dark_channel(I_over_A)
        t_hat = (1.0 - DCP_OMEGA * dark_over_A).astype(np.float32)

        # 4. Guided / box-filter refinement
        t_ref = cv2.boxFilter(t_hat, ddepth=-1, ksize=(DCP_PATCH, DCP_PATCH))
        t_ref = np.clip(t_ref, DCP_T0, 1.0)

        # 5. Fog density = mean(1 - t) × 100  (real measurement)
        fog_pct = float(np.mean(1.0 - t_ref) * 100.0)
        fog_pct = round(min(100.0, max(0.0, fog_pct)), 1)

        # 6. Scene recovery J = (I - A) / t + A
        t3 = np.stack([t_ref, t_ref, t_ref], axis=-1).astype(np.float64)
        img_d = img.astype(np.float64)
        J = np.zeros_like(img_d)
        for c in range(3):
            J[:, :, c] = (img_d[:, :, c] - float(A[c])) / np.maximum(t3[:, :, c], DCP_T0) + float(A[c])

        J = np.clip(J * 255.0, 0, 255).astype(np.uint8)
        return J, fog_pct, t_ref

    # ── Post-processing (CLAHE + sharpening) ──────────────────────────────

    @staticmethod
    def _apply_clahe(image: np.ndarray) -> np.ndarray:
        lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        cl = clahe.apply(l)
        return cv2.cvtColor(cv2.merge((cl, a, b)), cv2.COLOR_LAB2BGR)

    @staticmethod
    def _sharpen(image: np.ndarray) -> np.ndarray:
        gaussian = cv2.GaussianBlur(image, (0, 0), 2)
        return cv2.addWeighted(image, 1.4, gaussian, -0.4, 0)

    # ── Fog synthesis ──────────────────────────────────────────────────────

    @staticmethod
    def synthesize_fog(frame: np.ndarray, intensity: float = 0.6) -> np.ndarray:
        """
        Simulate atmospheric fog using the scattering model:
          I(x) = J(x)·t(x) + A·(1 - t(x))   where t(x) = exp(-beta · depth(x))
        depth proxy: vertical gradient (top=far, bottom=near)
        intensity : 0.0 = no fog, 1.0 = maximum fog
        """
        if intensity <= 0.0:
            return frame.copy()

        h, w = frame.shape[:2]
        beta = intensity * 3.0

        # Depth proxy: linear gradient, blurred
        grad = np.linspace(1.0, 0.0, h, dtype=np.float32)
        depth = np.tile(grad.reshape(h, 1), (1, w))
        depth = cv2.GaussianBlur(depth, (31, 31), 0)

        t = np.clip(np.exp(-beta * depth), 0.05, 1.0)
        t3 = np.stack([t, t, t], axis=-1)
        A = np.array([215.0, 215.0, 215.0], dtype=np.float32)   # winter fog colour

        J = frame.astype(np.float32)
        I = J * t3 + A * (1.0 - t3)
        return np.clip(I, 0, 255).astype(np.uint8)

    # ── Public API ─────────────────────────────────────────────────────────

    def enhance_frame(self, frame: np.ndarray) -> tuple:
        """
        Main pipeline: DCP dehaze + CLAHE sharpening.

        Returns
        -------
        enhanced_frame  : uint8 BGR
        fog_index       : float in [0, 1]  — normalized fog density
        fog_density     : str  "LOW" | "MEDIUM" | "HIGH"
        fog_density_pct : float in [0, 100] — raw % from transmission map
        """
        if frame is None or frame.size == 0:
            return frame, 0.0, "LOW", 0.0

        # Real DCP dehazing
        dehazed, fog_pct, _ = self._dehaze_dcp(frame)

        # Post-processing for visual quality
        enhanced = self._apply_clahe(dehazed)
        enhanced = self._sharpen(enhanced)

        # Normalised index and label
        fog_index = round(fog_pct / 100.0, 2)
        if fog_pct > 65.0:
            fog_density = "HIGH"
        elif fog_pct > 35.0:
            fog_density = "MEDIUM"
        else:
            fog_density = "LOW"

        return enhanced, fog_index, fog_density, fog_pct

    def estimate_fog_density(self, frame: np.ndarray) -> tuple:
        """
        Lightweight fog estimation using DCP (without full recovery).
        Returns (fog_index float, fog_density str).
        Compatible with old API.
        """
        _, fog_pct, _ = self._dehaze_dcp(frame)
        fog_index = round(fog_pct / 100.0, 2)
        fog_density = "HIGH" if fog_pct > 65 else "MEDIUM" if fog_pct > 35 else "LOW"
        return fog_index, fog_density
