# ============================================================
#  Nagar Nivaran — Start All Services
#  Run this from the project root:  .\start-all.ps1
# ============================================================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   Nagar Nivaran — Starting all services" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$root = Split-Path -Parent $MyInvocation.MyCommand.Definition

# 1. Frontend  (http://localhost:5173)
Write-Host "[1/4] Starting Frontend..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm install; npm run dev"

Start-Sleep -Seconds 2

# 2. GIS Service  (http://localhost:8003)
Write-Host "[2/4] Starting GIS Service..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\gis-service'; pip install -r requirements.txt -q; python -m uvicorn main:app --port 8003 --reload"

Start-Sleep -Seconds 2

# 3. CV Service  (http://localhost:8001)
Write-Host "[3/4] Starting CV Service..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\cv-service'; pip install fastapi uvicorn pillow ultralytics -q; python -m uvicorn main:app --port 8001 --reload"

Start-Sleep -Seconds 2

# 4. RAG Service  (http://localhost:8000)
Write-Host "[4/4] Starting RAG Service..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\rag-service'; pip install -r requirements.txt -q; python -m uvicorn app.main:app --port 8000 --reload"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  All services launching in new windows!" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Frontend  →  http://localhost:5173" -ForegroundColor Yellow
Write-Host "  RAG       →  http://localhost:8000" -ForegroundColor Yellow
Write-Host "  CV        →  http://localhost:8001" -ForegroundColor Yellow
Write-Host "  GIS       →  http://localhost:8003" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
