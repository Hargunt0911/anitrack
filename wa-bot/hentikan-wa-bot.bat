@echo off
title Hentikan AniTrack WA Bot
cd /d "%~dp0"

net session >nul 2>&1
if not %errorlevel% == 0 (
    echo Meminta izin Administrator agar bisa menghentikan WA Bot background ^(SYSTEM^)...
    powershell -NoProfile -Command "Start-Process cmd -Verb RunAs -Wait -ArgumentList '/c \"\"%~f0\"\"'"
    exit /b 0
)

if exist ".bot.pid" (
    set /p BOT_PID=<.bot.pid
    echo Menghentikan AniTrack WA Bot ^(PID %BOT_PID%^)...
    taskkill /PID %BOT_PID% /F >nul 2>&1
    del /q ".bot.pid" >nul 2>&1
)
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*wa-bot*index.js*' -or $_.CommandLine -like '*index.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; Write-Host ('[OK] Menghentikan PID ' + $_.ProcessId) }"
echo [OK] AniTrack WA Bot telah dihentikan.
echo.
pause
