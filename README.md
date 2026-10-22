# Nagar Nivaran 🛣️

A civic issue reporting platform for Kerala's urban local bodies — built with React, FastAPI, PostGIS, YOLOv11, and RAG-based AI routing.

---

## 🚀 Quick Start (Windows)

### 1. Clone & Switch to develop
```bash
git clone https://github.com/liz5040/nagar-nivaran.git
cd nagar-nivaran
git checkout develop
git pull origin develop
```

### 2. Run Everything (One command)
```powershell
.\start-all.ps1
```
This opens 4 terminal windows automatically — one per service.

---

## 🖥️ Services & Ports

| Service | Port | Command (manual) |
|---------|------|-----------------|
| **Frontend** (React/Vite) | `5173` | `cd frontend && npm install && npm run dev` |
| **RAG Service** (AI routing) | `8000` | `cd rag-service && pip install -r requirements.txt && python -m uvicorn app.main:app --port 8000 --reload` |
| **CV Service** (YOLO pothole detection) | `8001` | `cd cv-service && pip install fastapi uvicorn pillow ultralytics && python -m uvicorn main:app --port 8001 --reload` |
| **GIS Service** (PostGIS / road snapping) | `8003` | `cd gis-service && pip install -r requirements.txt && python -m uvicorn main:app --port 8003 --reload` |

Open the app at → **http://localhost:5173**

---

## 📦 Prerequisites

- **Node.js** v18+ and **npm**
- **Python** 3.10+
- **pip** (comes with Python)
- **PostgreSQL + PostGIS** (only needed for GIS road snapping; service works in offline/fallback mode without it)

---

## 🗂️ Project Structure

```
nagar-nivaran/
├── frontend/          # React + Vite PWA (TypeScript)
├── backend/           # Main backend API (FastAPI)
├── cv-service/        # YOLOv11 pothole detection  (port 8001)
├── rag-service/       # RAG-based statutory routing (port 8000)
├── gis-service/       # PostGIS road snapping & hotspots (port 8003)
├── dataset/           # Training data
├── runs/              # YOLO training outputs / weights
└── start-all.ps1      # One-click startup script (Windows)
```

---

## ⚙️ Features

- 📍 **GPS-based location** with ward & local body detection (GIS)
- 🤖 **AI pothole detection** from uploaded photos (CV / YOLOv11)
- 🧠 **Smart authority routing** — RAG finds correct department (PWD, KSEB, LSGD, etc.)
- 🗺️ **Road snapping** — identifies road ownership and agency
- 🔥 **Spatial hotspots** — clusters nearby reports using DBSCAN
- 📴 **Offline-first PWA** — works without internet, syncs when back online
- 📋 **My Reports** — track status of submitted issues

---

## 👥 Team Branches

| Branch | Purpose |
|--------|---------|
| `develop` | ✅ Main working branch — always pull from here |
| `main` | Stable releases only |
| `feature/*` | Individual feature branches (merge via PR into develop) |

> **Always branch off `develop` and open PRs back to `develop`.**