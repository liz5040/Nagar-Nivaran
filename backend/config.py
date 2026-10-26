import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env file
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./nagar_nivaran.db")
JWT_SECRET = os.getenv("JWT_SECRET", "nagar-nivaran-secure-secret-2026")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "60"))

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:8080,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

DEMO_MODE = os.getenv("DEMO_MODE", "true").lower() in ("true", "1", "yes")
MOCK_ENGINES = os.getenv("MOCK_ENGINES", "false").lower() in ("true", "1", "yes")

CV_URL = os.getenv("CV_URL", "http://localhost:8001")
GIS_URL = os.getenv("GIS_URL", "http://localhost:8003")
RAG_URL = os.getenv("RAG_URL", "http://localhost:8000")

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "8"))
PORT = int(os.getenv("PORT", "8080"))
