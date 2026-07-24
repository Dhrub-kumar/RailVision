import sqlite3
import os
import json
from datetime import datetime
from backend.config import DB_PATH

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Table for frame & video detection logs
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS detections (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            video_name TEXT,
            signal_status TEXT NOT NULL,
            signal_confidence REAL NOT NULL,
            obstacle_label TEXT NOT NULL,
            obstacle_confidence REAL NOT NULL,
            distance_m REAL NOT NULL,
            fog_density TEXT NOT NULL,
            fog_index REAL NOT NULL,
            risk_level TEXT NOT NULL,
            safe_speed_kmh INTEGER NOT NULL,
            recommended_action TEXT NOT NULL,
            gemini_explanation TEXT
        )
    ''')
    
    # Table for telemetry simulation
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS telemetry_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            train_speed_kmh REAL NOT NULL,
            braking_dist_m REAL NOT NULL,
            track_id TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            weather_condition TEXT NOT NULL
        )
    ''')
    
    conn.commit()
    conn.close()

def log_detection(signal_status, signal_conf, obstacle_label, obstacle_conf, 
                  distance_m, fog_density, fog_index, risk_level, safe_speed, 
                  action, explanation, video_name="demo_feed.mp4"):
    conn = get_db_connection()
    cursor = conn.cursor()
    now = datetime.now().isoformat()
    
    cursor.execute('''
        INSERT INTO detections (
            timestamp, video_name, signal_status, signal_confidence, obstacle_label,
            obstacle_confidence, distance_m, fog_density, fog_index, risk_level,
            safe_speed_kmh, recommended_action, gemini_explanation
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        now, video_name, signal_status, float(signal_conf), obstacle_label,
        float(obstacle_conf), float(distance_m), fog_density, float(fog_index),
        risk_level, int(safe_speed), action, explanation
    ))
    
    conn.commit()
    inserted_id = cursor.lastrowid
    conn.close()
    return inserted_id

def get_history(limit=50, risk_filter=None, search_query=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    query = "SELECT * FROM detections WHERE 1=1"
    params = []
    
    if risk_filter and risk_filter.lower() != 'all':
        query += " AND LOWER(risk_level) = LOWER(?)"
        params.append(risk_filter)
        
    if search_query:
        query += " AND (signal_status LIKE ? OR obstacle_label LIKE ? OR recommended_action LIKE ?)"
        pattern = f"%{search_query}%"
        params.extend([pattern, pattern, pattern])
        
    query += " ORDER BY id DESC LIMIT ?"
    params.append(limit)
    
    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_dashboard_stats():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("SELECT COUNT(*) FROM detections")
    total_detections = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM detections WHERE risk_level IN ('HIGH', 'CRITICAL')")
    high_risk_count = cursor.fetchone()[0]
    
    cursor.execute("SELECT signal_status, COUNT(*) as count FROM detections GROUP BY signal_status")
    signal_distribution = {row['signal_status']: row['count'] for row in cursor.fetchall()}
    
    cursor.execute("SELECT obstacle_label, COUNT(*) as count FROM detections GROUP BY obstacle_label")
    obstacle_distribution = {row['obstacle_label']: row['count'] for row in cursor.fetchall()}
    
    cursor.execute("SELECT risk_level, COUNT(*) as count FROM detections GROUP BY risk_level")
    risk_distribution = {row['risk_level']: row['count'] for row in cursor.fetchall()}

    cursor.execute("SELECT fog_density, COUNT(*) as count FROM detections GROUP BY fog_density")
    fog_distribution = {row['fog_density']: row['count'] for row in cursor.fetchall()}

    conn.close()
    return {
        "total_detections": total_detections,
        "high_risk_count": high_risk_count,
        "signal_distribution": signal_distribution,
        "obstacle_distribution": obstacle_distribution,
        "risk_distribution": risk_distribution,
        "fog_distribution": fog_distribution
    }

# Initialize database schema on import
init_db()
