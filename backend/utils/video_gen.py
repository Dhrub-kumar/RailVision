import cv2
import numpy as np
import os
from backend.config import VIDEOS_DIR

def generate_synthetic_foggy_railway_video(output_filename="sample_foggy_railway.mp4", duration_sec=5, fps=24):
    """
    Creates a synthetic high-quality foggy railway video for hackathon judges & quick demonstrations.
    Includes perspective railway tracks, fog layer, animated red/yellow/green signal, and obstacle.
    """
    filepath = os.path.join(VIDEOS_DIR, output_filename)
    width, height = 800, 450
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(filepath, fourcc, fps, (width, height))

    total_frames = duration_sec * fps

    for i in range(total_frames):
        # 1. Background sky & ground (Gray foggy gradient)
        frame = np.zeros((height, width, 3), dtype=np.uint8)
        frame[:, :] = (180, 185, 190)  # Foggy gray background

        # 2. Draw converging perspective railway tracks
        vanishing_x = width // 2
        vanishing_y = int(height * 0.4)

        # Left Rail
        cv2.line(frame, (vanishing_x - 10, vanishing_y), (100, height), (70, 70, 80), 6)
        # Right Rail
        cv2.line(frame, (vanishing_x + 10, vanishing_y), (700, height), (70, 70, 80), 6)

        # Sleepers / Ties (moving forward simulation)
        offset = (i * 12) % 40
        for y_pos in range(vanishing_y + 10 + offset, height, 35):
            scale = (y_pos - vanishing_y) / float(height - vanishing_y)
            x_left = int(vanishing_x - 10 - scale * (vanishing_x - 110))
            x_right = int(vanishing_x + 10 + scale * (700 - vanishing_x - 10))
            cv2.line(frame, (x_left, y_pos), (x_right, y_pos), (50, 40, 30), int(3 + scale * 4))

        # 3. Draw Railway Signal Post on Right Side
        sig_x, sig_y = 560, 160
        cv2.rectangle(frame, (sig_x, sig_y), (sig_x + 12, sig_y + 120), (40, 40, 40), -1) # Post
        cv2.rectangle(frame, (sig_x - 10, sig_y), (sig_x + 22, sig_y + 60), (20, 20, 20), -1) # Signal box

        # Signal Light (Animates from Yellow to Red as train approaches)
        if i < total_frames * 0.4:
            sig_color = (0, 255, 255) # Yellow
        else:
            sig_color = (0, 0, 255) # Red

        cv2.circle(frame, (sig_x + 6, sig_y + 20), 10, sig_color, -1)
        cv2.circle(frame, (sig_x + 6, sig_y + 20), 12, (255, 255, 255), 2)

        # 4. Draw Track Obstacle (e.g. Fallen tree / Cattle on tracks moving closer)
        obs_progress = i / float(total_frames)
        obs_y = int(vanishing_y + 30 + obs_progress * (height - vanishing_y - 120))
        scale = (obs_y - vanishing_y) / float(height - vanishing_y)
        obs_w = int(40 * scale)
        obs_h = int(50 * scale)
        obs_x = int(vanishing_x - obs_w // 2)

        # Obstacle shape
        cv2.rectangle(frame, (obs_x, obs_y), (obs_x + obs_w, obs_y + obs_h), (30, 80, 150), -1)
        cv2.putText(frame, "OBSTACLE", (obs_x - 10, obs_y - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.4 * scale, (0, 0, 255), 1)

        # 5. Overlay Heavy Fog Layer (Gaussian Noise & Low Contrast Alpha Blend)
        fog_layer = np.full((height, width, 3), 200, dtype=np.uint8)
        alpha = 0.55 + 0.1 * np.sin(i / 10.0) # Pulsing fog density
        frame = cv2.addWeighted(frame, 1.0 - alpha, fog_layer, alpha, 0)

        out.write(frame)

    out.release()
    print(f"Synthetic foggy railway video generated at: {filepath}")
    return filepath

if __name__ == "__main__":
    generate_synthetic_foggy_railway_video()
