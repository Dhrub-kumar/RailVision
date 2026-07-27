import sys, site
# Ensure --user installed packages (transformers, torch) are visible to uvicorn workers
for _sp in site.getusersitepackages() if isinstance(site.getusersitepackages(), list) else [site.getusersitepackages()]:
    if _sp not in sys.path:
        sys.path.insert(0, _sp)

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from backend.api.routes import router as api_router
from backend.config import VIDEOS_DIR, RESULTS_DIR

app = FastAPI(
    title="AI-Based Smart Fog Vision & Signal Assistance System",
    description="IIT Jammu Hackathon Prototype Backend API",
    version="1.0.0"
)

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount videos and results static folders
app.mount("/videos", StaticFiles(directory=VIDEOS_DIR), name="videos")
app.mount("/results", StaticFiles(directory=RESULTS_DIR), name="results")

# Include main router
app.include_router(api_router)

@app.get("/")
def root():
    return {
        "message": "AI-Based Smart Fog Vision & Signal Assistance System Backend API",
        "docs_url": "/docs",
        "health_check": "/api/health"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
