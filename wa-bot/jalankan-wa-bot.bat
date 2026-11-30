@echo off
cd /d "%~dp0"

if not exist "node_modules" (
    echo [AniTrack WA Bot] Memasang library pertama kali...
    call npm install
)

REM Jalankan bot 100%% tersembunyi di background (tanpa jendela CMD tetap terbuka)
start "" wscript.exe "%~dp0jalankan-senyap.vbs"

REM Buka panel web hanya jika PANEL_ENABLED bukan false (dan browser boleh ditutup kapan saja)
findstr /I /R "^PANEL_ENABLED=false" ".env" >nul 2>&1
if errorlevel 1 (
    timeout /t 2 /nobreak >nul
    start "" "http://127.0.0.1:3001"
)
exit /b 0
