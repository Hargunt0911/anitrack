@echo off
title Pasang Auto-Start AniTrack WA Bot (Kebal Mati Lampu)
set "BOT_DIR=%~dp0"
set "VBS_PATH=%BOT_DIR%jalankan-senyap.vbs"
set "STARTUP_VBS=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\AniTrack-WA-Bot.vbs"

REM 1. Pasang di Folder Startup User (jalan otomatis setiap masuk Desktop Windows)
(
echo Set WshShell = CreateObject("WScript.Shell"^)
echo WshShell.Run "wscript.exe """ ^& "%VBS_PATH%" ^& """", 0, False
) > "%STARTUP_VBS%"

REM 2. Pasang Task Scheduler AT STARTUP (jalan otomatis bahkan saat masih di Lock Screen!)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument '\"%VBS_PATH%\"' -WorkingDirectory '%BOT_DIR%';" ^
  "$triggerBoot = New-ScheduledTaskTrigger -AtStartup; $triggerBoot.Delay = 'PT20S';" ^
  "$triggerLogon = New-ScheduledTaskTrigger -AtLogOn;" ^
  "$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1);" ^
  "try { Register-ScheduledTask -TaskName 'AniTrack-WA-Bot-Boot' -Action $action -Trigger @($triggerBoot,$triggerLogon) -Settings $settings -User 'SYSTEM' -RunLevel Highest -Force -ErrorAction Stop | Out-Null; Write-Host '[OK] Task Scheduler AT STARTUP (SYSTEM) terpasang! WA Bot nyala bahkan sebelum login Windows.' } catch { Write-Host '[INFO] Task Scheduler AT STARTUP butuh klik kanan -> Run as Administrator. Startup saat login Desktop tetap sudah aktif.' }"

REM 3. Langsung nyalakan bot secara senyap sekarang juga (jika belum berjalan)
start "" wscript.exe "%VBS_PATH%"

echo.
echo ============================================================
echo  Auto-Start Background SENYAP BERHASIL dipasang!
echo  - Bot sudah langsung aktif di background sekarang juga
echo  - Anti-crash saat router/Wi-Fi sekolah baru menyala (auto-retry 10 dtk)
echo  - Untuk nyala otomatis sebelum login Windows (Lock Screen):
echo    Klik kanan file ini -> Run as Administrator (1x saja)
echo  - Agar PC langsung menyala otomatis setelah mati lampu:
echo    Aktifkan "Restore AC Power Loss = Power On" di BIOS PC
echo ============================================================
echo.
pause
