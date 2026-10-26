# ============================================================
#  Nagar Nivaran - Start All Services (Frontend on port 5173)
#  Run this from the project root:  .\start-all.ps1
# ============================================================

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Nagar Nivaran - Launching All Services on Port 5173" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$root = Split-Path -Parent $MyInvocation.MyCommand.Definition
$python = if (Test-Path "$root\gis-service\venv\Scripts\python.exe") { "$root\gis-service\venv\Scripts\python.exe" } elseif (Test-Path "$root\venv\Scripts\python.exe") { "$root\venv\Scripts\python.exe" } else { "python" }

# 1. GIS Service  (http://localhost:8003)
Write-Host "[1/4] Starting GIS Service on port 8003..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\gis-service'; & '$python' -m uvicorn main:app --port 8003 --reload"
Start-Sleep -Seconds 1

# 2. CV Service  (http://localhost:8001)
Write-Host "[2/4] Starting CV Service on port 8001..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\cv-service'; & '$python' -m uvicorn main:app --port 8001 --reload"
Start-Sleep -Seconds 1

# 3. RAG Service  (http://localhost:8000)
Write-Host "[3/5] Starting RAG Service on port 8000..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\rag-service'; & '$python' -m uvicorn app.main:app --port 8000 --reload"
Start-Sleep -Seconds 1

# 4. Core Backend API  (http://localhost:8080)
Write-Host "[4/5] Starting Core Backend API on port 8080..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; & '$python' -m uvicorn main:app --port 8080 --reload"
Start-Sleep -Seconds 1

# 5. Frontend  (http://localhost:5173)
Write-Host "[5/5] Starting Frontend on port 5173..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"
Start-Sleep -Seconds 2

# Open browser to 5173
Start-Process "http://localhost:5173"

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  All services launched successfully!" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Web Application -> http://localhost:5173" -ForegroundColor Yellow
Write-Host "  Backend API     -> http://localhost:8080" -ForegroundColor Green
Write-Host "  GIS Service     -> http://localhost:8003" -ForegroundColor DarkGray
Write-Host "  CV Service      -> http://localhost:8001" -ForegroundColor DarkGray
Write-Host "  RAG Service     -> http://localhost:8000" -ForegroundColor DarkGray
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""
