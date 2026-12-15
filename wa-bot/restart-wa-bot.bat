@echo off
title Restart AniTrack WA Bot
cd /d "%~dp0"

net session >nul 2>&1
if not %errorlevel% == 0 (
    echo Meminta izin Administrator untuk me-restart WA Bot ^(klik YES^)...
    powershell -NoProfile -Command "Start-Process cmd -Verb RunAs -Wait -ArgumentList '/c \"\"%~f0\"\"'"
    exit /b 0
)

echo Menghentikan proses WA Bot lama...
if exist ".bot.pid" (
    set /p BOT_PID=<.bot.pid
    taskkill /PID %BOT_PID% /F >nul 2>&1
    del /q ".bot.pid" >nul 2>&1
)
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*wa-bot*index.js*' -or $_.CommandLine -like '*index.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
timeout /t 2 /nobreak >nul

echo Menyalakan ulang WA Bot versi terbaru...
start "" wscript.exe "%~dp0jalankan-senyap.vbs"
timeout /t 4 /nobreak >nul
echo [OK] AniTrack WA Bot sudah di-restart dengan kode terbaru!
echo.
pause
