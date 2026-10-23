# ============================================================
#  Nagar Nivaran - Launch Full Stack
#  Run this from the project root:  .\start-all.ps1
# ============================================================

$root = Split-Path -Parent $MyInvocation.MyCommand.Definition

# Auto-detect python / pip (venv or global)
$pythonCmd = if (Test-Path "$root\venv\Scripts\python.exe") { "$root\venv\Scripts\python.exe" } else { "python" }
$pipCmd    = if (Test-Path "$root\venv\Scripts\pip.exe")    { "$root\venv\Scripts\pip.exe" }    else { "pip" }

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Nagar Nivaran - Launching full stack" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. Backend Orchestrator (port 8001)
Write-Host "[1/5] Backend API  -> http://localhost:8001" -ForegroundColor Green
$cmd1 = "cd '$root'; & '$pipCmd' install -r backend\requirements.txt -q; & '$pythonCmd' -m uvicorn backend.main:app --host 0.0.0.0 --port 8001 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd1
Start-Sleep -Seconds 2

# 2. CV Service  (port 8002)
Write-Host "[2/5] CV Service   -> http://localhost:8002" -ForegroundColor Green
$cmd2 = "cd '$root\cv-service'; & '$pipCmd' install -r requirements.txt -q; & '$pythonCmd' -m uvicorn main:app --host 0.0.0.0 --port 8002 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd2
Start-Sleep -Seconds 2

# 3. GIS Service  (port 8003)
Write-Host "[3/5] GIS Service  -> http://localhost:8003" -ForegroundColor Green
$cmd3 = "cd '$root\gis-service'; & '$pipCmd' install -r requirements.txt -q; & '$pythonCmd' -m uvicorn main:app --host 0.0.0.0 --port 8003 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd3
Start-Sleep -Seconds 2

# 4. RAG Service  (port 8000)
Write-Host "[4/5] RAG Service  -> http://localhost:8000" -ForegroundColor Green
$cmd4 = "cd '$root\rag-service'; & '$pipCmd' install -r requirements.txt -q; & '$pythonCmd' -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd4
Start-Sleep -Seconds 2

# 5. Frontend UI  (port 5173)
Write-Host "[5/5] Frontend UI  -> http://localhost:5173" -ForegroundColor Green
$cmd5 = "cd '$root\frontend'; npm install; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd5
Start-Sleep -Seconds 3

# Wait for backend health then open browser
Write-Host ""
Write-Host "  Waiting for backend to be ready..." -ForegroundColor DarkGray
$maxWait = 60
$waited  = 0
while ($waited -lt $maxWait) {
    try {
        Invoke-RestMethod -Uri "http://localhost:8001/health" -ErrorAction Stop | Out-Null
        Write-Host "  Backend is ready!" -ForegroundColor Green
        break
    } catch {
        Start-Sleep -Seconds 2
        $waited += 2
        Write-Host "  ... $waited s" -ForegroundColor DarkGray
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  All services started!" -ForegroundColor Green
Write-Host ""
Write-Host "  Frontend  ->  http://localhost:5173"     -ForegroundColor White
Write-Host "  Backend   ->  http://localhost:8001/docs" -ForegroundColor White
Write-Host "  CV        ->  http://localhost:8002/docs" -ForegroundColor White
Write-Host "  GIS       ->  http://localhost:8003/docs" -ForegroundColor White
Write-Host "  RAG       ->  http://localhost:8000/docs" -ForegroundColor White
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Start-Process "http://localhost:5173"
