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

    def analyze_safety(self, signal_status, obstacle_label, fog_density, distance_m, 
                       current_speed_kmh=65.0, track_condition="WET", train_weight_tons=3000, 
                       braking_distance_m=800.0, signal_position="AHEAD_LEFT", 
                       visibility_m=100.0, collision_probability_pct=0.0, 
                       risk_score=0, system_confidence=90.0):
        """
        Sends structured JSON telemetry to Gemini 2.5 Flash and returns decision output.
        """
        if self.model and self.api_key:
            try:
                prompt = f"""
You are an expert AI Railway Safety Orchestration Agent for Indian Railways.
Analyze the following multi-agent AI pipeline inputs:
- Signal Status: {signal_status}
- Detected Track Obstacle: {obstacle_label}
- Fog Density (DCP): {fog_density}
- Measured Visibility Range (MOR): {visibility_m} meters
- Obstacle/Signal Distance: {distance_m} meters
- Collision Probability: {collision_probability_pct}%
- Risk Score: {risk_score}/100
- Multi-Agent Pipeline Confidence: {system_confidence}%
- Current Train Speed: {current_speed_kmh} km/h
- Track Condition: {track_condition}
- Train Weight: {train_weight_tons} tons
- Safe Braking Distance (Physics): {braking_distance_m} meters

Respond ONLY with a raw JSON object containing these exact keys:
{{
  "risk_level": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "safe_speed_kmh": number,
  "reason": "short explanation",
  "recommended_action": "action for loco pilot",
  "voice_alert": "Short alert to speak aloud",
  "safety_explanation": "detailed multi-sentence safety guidance for control room and loco pilot",
  "collision_probability_pct": number,
  "risk_score": number,
  "ai_confidence": number
}}
"""
                response = self.model.generate_content(prompt)
                text = response.text.strip()
                if text.startswith("```json"):
                    text = text[7:]
                if text.endswith("```"):
                    text = text[:-3]
                text = text.strip()

                parsed = json.loads(text)
                return parsed
            except Exception as e:
                logger.error(f"Gemini API call failed: {e}. Falling back to local reasoning.")

        return self._local_reasoning(signal_status, obstacle_label, fog_density, distance_m, 
                                      current_speed_kmh, track_condition, train_weight_tons, 
                                      braking_distance_m, visibility_m, collision_probability_pct, 
                                      risk_score, system_confidence)

    def _local_reasoning(self, signal, obstacle, fog, dist, speed, track_condition, weight, 
                         braking_dist, visibility_m, col_prob, risk_s, sys_conf):
        """
        Fallback local reasoning engine generating the required AI parameters.
        """
        is_red = signal.upper() == "RED"
        is_yellow = signal.upper() == "YELLOW"
        has_obstacle = obstacle.upper() not in ["NONE", "CLEAR", "UNKNOWN", "N/A"]

        # Calculate collision probability
        calculated_col_prob = col_prob
        if has_obstacle and dist is not None:
            if dist < braking_dist:
                excess_ratio = min(1.0, (braking_dist - dist) / braking_dist)
                calculated_col_prob = round(30.0 + excess_ratio * 70.0, 1)
            else:
                calculated_col_prob = round(max(0.0, (braking_dist / dist) * 15.0), 1)
        elif is_red:
            calculated_col_prob = 15.0
        else:
            calculated_col_prob = 0.0

        # Calculate risk score
        calculated_risk_score = risk_s
        if has_obstacle and dist is not None:
            danger_factor = max(0, 100 - int(dist))
            calculated_risk_score = min(100, danger_factor + (30 if is_red else 10))
        elif is_red:
            calculated_risk_score = 75
        elif is_yellow:
            calculated_risk_score = 45
        elif fog.upper() == "HIGH":
            calculated_risk_score = 55
        else:
            calculated_risk_score = 12

        # Risk level mapping
        if calculated_risk_score > 75 or calculated_col_prob > 60:
            risk = "CRITICAL"
            safe_speed = 0
            action = "EMERGENCY BRAKING IMMEDIATELY"
            voice_alert = f"Emergency! Obstacle detected at {dist} meters."
            reason = f"Immediate collision hazard: {obstacle} at {dist}m."
            explanation = f"Locomotive safety system warns of high collision probability ({calculated_col_prob}%). Emergency brakes must be deployed immediately."
        elif calculated_risk_score > 40:
            risk = "HIGH" if fog.upper() == "HIGH" else "MEDIUM"
            safe_speed = 25 if fog.upper() == "HIGH" else 35
            action = f"Reduce speed to {safe_speed} km/h and proceed with caution"
            voice_alert = "Caution. Reduce speed."
            reason = f"Visibility limited to {visibility_m}m. Signal is {signal}."
            explanation = f"Dense fog detected. Maintain speed under {safe_speed} km/h."
        else:
            risk = "LOW"
            safe_speed = 60
            action = "Proceed at controlled speed"
            voice_alert = "Track clear. Proceed."
            reason = "No immediate hazards detected on track."
            explanation = "Normal operations. Keep visibility range under constant monitoring."

        return {
            "risk_level": risk,
            "safe_speed_kmh": safe_speed,
            "reason": reason,
            "recommended_action": action,
            "safety_explanation": explanation,
            "voice_alert": voice_alert,
            "collision_probability_pct": calculated_col_prob,
            "risk_score": calculated_risk_score,
            "ai_confidence": sys_conf
        }
