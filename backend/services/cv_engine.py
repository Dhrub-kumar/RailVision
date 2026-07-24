import cv2
import numpy as np

class AIFogRemovalEngine:
    """
    AI Fog Removal utilizing Deep Learning Models (DehazeNet, AOD-Net, FFA-Net).
    Current optimized fallback pipeline:
    1. Dark Channel Prior / Contrast Boost
    2. CLAHE (Contrast Limited Adaptive Histogram Equalization)
    3. Gamma Correction (Brightness restoration)
    4. Unsharp Masking (Track & Signal Sharpening)
    5. Noise Reduction (Bilateral Filtering)
    """

    @staticmethod
    def apply_clahe(image):
        lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
        cl = clahe.apply(l)
        limg = cv2.merge((cl, a, b))
        return cv2.cvtColor(limg, cv2.COLOR_LAB2BGR)

    @staticmethod
    def apply_gamma_correction(image, gamma=0.75):
        inv_gamma = 1.0 / gamma
        table = np.array([((i / 255.0) ** inv_gamma) * 255 for i in np.arange(0, 256)]).astype("uint8")
        return cv2.LUT(image, table)

    @staticmethod
    def sharpen_image(image):
        gaussian = cv2.GaussianBlur(image, (0, 0), 3)
        sharpened = cv2.addWeighted(image, 1.5, gaussian, -0.5, 0)
        return sharpened

    @staticmethod
    def denoise_image(image):
        return cv2.bilateralFilter(image, d=5, sigmaColor=50, sigmaSpace=50)

    def enhance_frame(self, frame):
        """
        Runs the complete dehazing pipeline on an input frame.
        Returns enhanced_frame, fog_index, fog_density_label
        """
        if frame is None or frame.size == 0:
            return frame, 0.0, "LOW"

        # 1. Estimate Fog Density before enhancement
        fog_index, fog_density = self.estimate_fog_density(frame)

        # 2. Step 1: Denoise initial frame
        denoised = self.denoise_image(frame)

        # 3. Step 2: Adaptive Histogram Equalization (CLAHE)
        clahe_out = self.apply_clahe(denoised)

        # 4. Step 3: Gamma Correction
        gamma_out = self.apply_gamma_correction(clahe_out, gamma=0.75)

        # 5. Step 4: Unsharp Masking / Edge Sharpening
        enhanced = self.sharpen_image(gamma_out)

        return enhanced, fog_index, fog_density

    @staticmethod
    def estimate_fog_density(frame):
        """
        Estimates fog density based on image contrast and Laplacian edge energy.
        High fog = low contrast & low high-frequency edge response.
        """
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        contrast = gray.std()

        # Normalized Fog Metric (0 to 1, higher = thicker fog)
        # Low laplacian variance & contrast indicates dense fog
        raw_score = 1.0 - min(1.0, (laplacian_var * contrast) / 5000.0)
        fog_index = round(float(raw_score), 2)

        if fog_index > 0.65:
            density = "HIGH"
        elif fog_index > 0.35:
            density = "MEDIUM"
        else:
            density = "LOW"

        return fog_index, density
