import os
import json
import logging
from backend.config import GEMINI_API_KEY

logger = logging.getLogger(__name__)

class GeminiReasoningEngine:
    """
    AI Decision Support System using Gemini 2.5 Flash (Google AI Studio Free Tier).
    Evaluates computer vision telemetry and generates safety recommendations for loco pilots.
    """

    def __init__(self, api_key=None):
        self.api_key = api_key or GEMINI_API_KEY
        self.client = None
        
        if self.api_key:
            try:
                import google.generativeai as genai
                genai.configure(api_key=self.api_key)
                self.model = genai.GenerativeModel('gemini-2.5-flash')
                logger.info("Gemini 2.5 Flash API client initialized successfully.")
            except Exception as e:
                logger.warning(f"Failed to initialize Gemini SDK: {e}. Using local AI reasoning engine.")
                self.model = None
        else:
            self.model = None

    def analyze_safety(self, signal_status, obstacle_label, fog_density, distance_m, current_speed_kmh=65.0, track_condition="WET", train_weight_tons=3000, braking_distance_m=800.0, signal_position="AHEAD_LEFT"):
        """
        Sends structured JSON telemetry to Gemini 2.5 Flash and returns decision output.
        """
        # If Gemini API key is configured and client active, call Google AI Studio Free Tier
        if self.model and self.api_key:
            try:
                prompt = f"""
You are an expert Railway Safety AI Assistant for Indian Railways operating in dense fog.
Analyze the following real-time computer vision telemetry:
- Signal Status: {signal_status}
- Detected Track Obstacle: {obstacle_label}
- Fog Density: {fog_density}
- Obstacle/Signal Distance: {distance_m} meters
- Current Train Speed: {current_speed_kmh} km/h
- Track Condition: {track_condition}
- Train Weight: {train_weight_tons} tons
- Safe Braking Distance (Physics): {braking_distance_m} meters
- Signal Position: {signal_position}

Respond ONLY with a raw JSON object containing these exact keys:
{{
  "risk_level": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "safe_speed_kmh": number,
  "reason": "short explanation",
  "recommended_action": "action for loco pilot",
  "voice_alert": "Short alert like 'Fog density high.' or 'Reduce speed.'",
  "safety_explanation": "detailed multi-sentence safety guidance for control room and loco pilot"
}}
"""
                response = self.model.generate_content(prompt)
                text = response.text.strip()
                # Clean markdown json block if wrapped
                if text.startswith("```json"):
                    text = text[7:]
                if text.endswith("```"):
                    text = text[:-3]
                text = text.strip()

                parsed = json.loads(text)
                return parsed
            except Exception as e:
                logger.error(f"Gemini API call failed or timed out: {e}. Falling back to deterministic reasoning engine.")

        # Fallback local reasoning algorithm for offline hackathon demonstration
        return self._rule_based_reasoning(signal_status, obstacle_label, fog_density, distance_m, current_speed_kmh, track_condition, train_weight_tons, braking_distance_m)

    def _rule_based_reasoning(self, signal, obstacle, fog, dist, speed, track_condition, weight, braking_dist):
        """
        Deterministic Railway Safety Reasoning Engine based on Indian Railways Safety Manual.
        """
        is_red = signal.upper() == "RED"
        is_yellow = signal.upper() == "YELLOW"
        has_obstacle = obstacle.upper() not in ["NONE", "CLEAR", "UNKNOWN", "N/A"] and dist < 150.0

        if is_red or (has_obstacle and dist < 60.0):
            risk = "CRITICAL"
            safe_speed = 0
            reason = f"Immediate hazard! {signal} signal with obstacle '{obstacle}' at {dist}m. Braking dist {braking_dist}m."
            action = "EMERGENCY BRAKING IMMEDIATELY"
            voice_alert = "Obstacle detected. Reduce speed."
            explanation = (
                f"CRITICAL WARNING: Loco pilot must initiate emergency braking system immediately. "
                f"Signal is {signal} and an obstacle ('{obstacle}') is detected within braking distance ({dist}m < {braking_dist}m). "
                f"Current speed of {speed} km/h with {weight}t train on {track_condition} track requires immediate deceleration."
            )
        elif is_yellow or (has_obstacle and dist < 120.0) or fog.upper() == "HIGH":
            risk = "HIGH" if dist < 100.0 else "MEDIUM"
            safe_speed = 25 if fog.upper() == "HIGH" else 35
            reason = f"Caution required. {signal} signal, fog level {fog}, obstacle distance {dist}m."
            action = f"Reduce speed to {safe_speed} km/h and sound horn continuously"
            voice_alert = "Fog density high. Reduce speed." if fog.upper() == "HIGH" else "Signal detected."
            explanation = (
                f"SAFETY ADVISORY: Dense fog ({fog}) reduces clear line-of-sight. "
                f"Signal indicates {signal}. Loco pilot should throttle down from {speed} km/h to {safe_speed} km/h "
                f"and maintain high visual vigilance on track ahead. Track is {track_condition}."
            )
        else:
            risk = "LOW"
            safe_speed = min(speed, 60.0)
            reason = "Track clear, green signal ahead. Fog density moderate to low."
            action = "Proceed at controlled speed with caution"
            voice_alert = "Signal detected. Proceed."
            explanation = (
                f"ALL CLEAR: Railway signal is GREEN. Track condition verified clear up to {dist} meters. "
                f"Recommended cruise speed is {safe_speed} km/h in current visibility conditions. Train weight is {weight}t."
            )

        return {
            "risk_level": risk,
            "safe_speed_kmh": int(safe_speed),
            "reason": reason,
            "recommended_action": action,
            "safety_explanation": explanation,
            "voice_alert": voice_alert
        }
