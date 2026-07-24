# System Architecture & Technical Diagrams

## 1. System Architecture Overview

```mermaid
graph TD
    A["Locomotive HD Camera / Video Feed"] --> B["OpenCV Fog Dehazing Engine"]
    B --> C["CLAHE + Gamma Correction + Denoising"]
    C --> D["Signal & Obstacle Object Detector"]
    D --> E["Monocular Distance Estimator"]
    D --> F["Fog Density Calculator"]
    
    E & F & D --> G["Gemini 2.5 Flash AI Engine"]
    G --> H["Safety Risk Rating & Speed Recommendation"]
    
    H --> I["React Glassmorphic Dashboard"]
    H --> J["Browser Web Speech API Voice Alerts"]
    H --> K["SQLite Local Audit DB"]
```

## 2. Sequence Diagram (Real-Time Vision & Safety Alert Flow)

```mermaid
sequenceDiagram
    autonumber
    participant Camera as Locomotive Camera / Video
    participant CV as OpenCV CV Engine
    participant Yolo as Object Detector
    participant AI as Gemini 2.5 Flash
    participant DB as SQLite DB
    participant UI as React Dashboard
    participant Voice as Web Speech API

    Camera->>CV: Stream Foggy Video Frame
    CV->>CV: Apply CLAHE, Gamma (0.75), Sharpening
    CV->>Yolo: Send Enhanced Frame
    Yolo->>Yolo: Detect Signals (Red/Yellow/Green) & Obstacles
    Yolo->>Yolo: Calculate Monocular Distance & Fog Index
    Yolo->>AI: Send Structured Telemetry Payload
    AI-->>Yolo: Return Risk Level, Safe Speed, Recommended Action
    Yolo->>DB: Log Detection Audit Entry
    Yolo->>UI: Stream Dual Image & HUD Telemetry
    UI->>Voice: Trigger Immediate Voice Alert if Critical
```

## 3. Data Flow Diagram (DFD)

```mermaid
flowchart LR
    Sub1["Video Feed / Frame"] --> Proc1["Dehazing (OpenCV)"]
    Proc1 --> Proc2["Signal & Obstacle Detection"]
    Proc2 --> Proc3["Distance & Fog Telemetry"]
    Proc3 --> Proc4["Gemini 2.5 Reasoning API"]
    Proc4 --> Out1["Loco Pilot Voice Alert"]
    Proc4 --> Out2["SQLite Audit Storage"]
    Proc4 --> Out3["Control Dashboard Display"]
```

## 4. Judging Presentation Outline (IIT Jammu)

1. **Problem Statement (1 Min)**: Winter fog in Jammu causes low visibility (<15m), train delays, and signal blindness.
2. **OpenCV Image Dehazing (1 Min)**: Live before-after demonstration of CLAHE, Gamma, and sharpening filters restoring visibility.
3. **Signal & Obstacle HUD (1 Min)**: Real-time bounding boxes showing Red signal detection and obstacle distance estimation without LiDAR.
4. **Gemini 2.5 Decision Support (1 Min)**: Structured JSON reasoning providing safe target speed recommendations.
5. **Zero Cost & Local Architecture (1 Min)**: 100% free, running locally on laptop using browser native voice alerts and SQLite.
