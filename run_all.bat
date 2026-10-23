@echo off
title Nagar Nivaran - Full Stack Launcher
echo ========================================================
echo           STARTING NAGAR NIVARAN SERVICES
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/2] Starting CV Service (Port 8001)...
start "Nagar Nivaran - CV Service (8001)" cmd /k "cd cv-service && ..\venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload"

echo [2/2] Starting Frontend App (Port 5173)...
start "Nagar Nivaran - Frontend (5173)" cmd /k "cd frontend && npm run dev"

timeout /t 3 /nobreak >nul

echo.
echo ========================================================
echo   All services launched!
echo   Frontend : http://localhost:5173
echo   CV API   : http://localhost:8001/docs
echo ========================================================
echo.
start http://localhost:5173
pause
