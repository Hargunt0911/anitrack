@echo off
title Pasang Auto-Start AniTrack WA Bot (Kebal Mati Lampu)
set "BOT_DIR=%~dp0"
set "VBS_PATH=%BOT_DIR%jalankan-senyap.vbs"
set "PS1_PATH=%BOT_DIR%daftar-task-boot.ps1"
set "STARTUP_VBS=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\AniTrack-WA-Bot.vbs"

REM 1. Pasang di Folder Startup User (jalan otomatis setiap masuk Desktop Windows)
(
echo Set WshShell = CreateObject("WScript.Shell"^)
echo WshShell.Run "wscript.exe """ ^& "%VBS_PATH%" ^& """", 0, False
) > "%STARTUP_VBS%"
echo [OK] Shortcut Startup Desktop terpasang.

REM 2. Pasang Task Scheduler AT STARTUP (jalan otomatis bahkan saat masih di Lock Screen!)
net session >nul 2>&1
if %errorlevel% == 0 (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1_PATH%"
) else (
    echo [INFO] Meminta izin Administrator ^(klik YES pada popup UAC^)...
    powershell -NoProfile -Command "Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%PS1_PATH%\"'"
)

REM 3. Cek hasil akhir Task Scheduler
schtasks /Query /TN "AniTrack-WA-Bot-Boot" >nul 2>&1
if %errorlevel% == 0 (
    echo [VERIFIED] Task Scheduler "AniTrack-WA-Bot-Boot" AKTIF ^(nyala sebelum login Windows^)!
) else (
    echo [PERHATIAN] Task Scheduler belum terpasang ^(klik Yes pada popup UAC atau klik kanan -> Run as administrator^).
)

REM 4. Langsung nyalakan bot secara senyap sekarang juga (jika belum berjalan)
start "" wscript.exe "%VBS_PATH%"

echo.
echo ============================================================
echo  Selesai!
echo  - WA Bot berjalan senyap di background + anti-crash auto-retry 10 dtk
echo  - Agar PC langsung menyala otomatis setelah mati lampu:
echo    Aktifkan "Restore AC Power Loss = Power On" di BIOS PC
echo ============================================================
echo.
pause
