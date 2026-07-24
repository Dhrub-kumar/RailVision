@echo off
echo =========================================================
echo Starting AI-Based Smart Fog Vision ^& Signal Assistance System
echo IIT Jammu Hackathon Prototype
echo =========================================================

set PATH=C:\Users\dhruv\AppData\Local\Programs\Python\Python312;C:\Users\dhruv\AppData\Local\Programs\Python\Python312\Scripts;C:\Users\dhruv\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.LTS_Microsoft.Winget.Source_8wekyb3d8bbwe\node-v24.18.0-win-x64;%PATH%
set PYTHONPATH=.

echo Starting FastAPI Backend Server on http://localhost:8000 ...
start cmd /k "set PYTHONPATH=. && set PATH=C:\Users\dhruv\AppData\Local\Programs\Python\Python312;C:\Users\dhruv\AppData\Local\Programs\Python\Python312\Scripts;%PATH% && python -m backend.main"

echo Starting Vite React Frontend on http://localhost:5173 ...
start cmd /k "set PATH=C:\Users\dhruv\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.LTS_Microsoft.Winget.Source_8wekyb3d8bbwe\node-v24.18.0-win-x64;%PATH% && cd frontend && npm run dev"

echo Done! Both servers are running.
echo Open http://localhost:5173 in your browser to test.
