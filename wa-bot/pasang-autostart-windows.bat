@echo off
set "BOT_DIR=%~dp0"
set "STARTUP_VBS=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\AniTrack-WA-Bot.vbs"

(
echo Set WshShell = CreateObject("WScript.Shell"^)
echo WshShell.Run "wscript.exe """ ^& "%BOT_DIR%jalankan-senyap.vbs" ^& """", 0, False
) > "%STARTUP_VBS%"

REM Langsung nyalakan bot secara senyap sekarang juga (jika belum berjalan)
start "" wscript.exe "%BOT_DIR%jalankan-senyap.vbs"

echo.
echo ============================================================
echo  Auto-Start Background SENYAP BERHASIL dipasang!
echo  - Bot sudah langsung aktif di background sekarang juga
echo  - Tidak membuka jendela CMD
echo  - Tidak membuka browser / tab WhatsApp Web
echo  - Otomatis jalan tersembunyi setiap PC kantor menyala
echo ============================================================
echo.
pause
