@echo off
echo ========================================
echo    Nagar Nivaran - Starting all services
echo ========================================

set ROOT=%~dp0

:: 1. Frontend (port 5173)
echo [1/4] Starting Frontend...
start "Frontend (Vite)" cmd /k "cd /d %ROOT%frontend && npm install && npm run dev"
timeout /t 2 >nul

:: 2. GIS Service (port 8003)
echo [2/4] Starting GIS Service...
start "GIS Service (8003)" cmd /k "cd /d %ROOT%gis-service && pip install -r requirements.txt -q && python -m uvicorn main:app --port 8003 --reload"
timeout /t 2 >nul

:: 3. CV Service (port 8001)
echo [3/4] Starting CV Service...
start "CV Service (8001)" cmd /k "cd /d %ROOT%cv-service && pip install -r requirements.txt -q && python -m uvicorn main:app --port 8001 --reload"
timeout /t 2 >nul

:: 4. RAG Service (port 8000)
echo [4/5] Starting RAG Service...
start "RAG Service (8000)" cmd /k "cd /d %ROOT%rag-service && pip install -r requirements.txt -q && python -m uvicorn app.main:app --port 8000 --reload"
timeout /t 2 >nul

:: 5. Core Backend API (port 8080)
echo [5/5] Starting Backend API...
start "Backend API (8080)" cmd /k "cd /d %ROOT%backend && pip install -r requirements.txt -q && python -m uvicorn main:app --port 8080 --reload"

echo.
echo ========================================
echo   All 5 services launched!
echo   Frontend  -^>  http://localhost:5173
echo   Backend   -^>  http://localhost:8080
echo   RAG       -^>  http://localhost:8000
echo   CV        -^>  http://localhost:8001
echo   GIS       -^>  http://localhost:8003
echo ========================================
echo.
pause
