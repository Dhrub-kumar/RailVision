import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATABASE_DIR = os.path.join(BASE_DIR, "database")
VIDEOS_DIR = os.path.join(BASE_DIR, "videos")
RESULTS_DIR = os.path.join(BASE_DIR, "results")
DB_PATH = os.path.join(DATABASE_DIR, "sqlite.db")

# Ensure required directories exist
for folder in [DATABASE_DIR, VIDEOS_DIR, RESULTS_DIR]:
    os.makedirs(folder, exist_ok=True)

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
