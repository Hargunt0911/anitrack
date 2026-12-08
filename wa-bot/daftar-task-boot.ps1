$ErrorActionPreference = 'Stop'
$botDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$vbsPath = Join-Path $botDir 'jalankan-senyap.vbs'

$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('"' + $vbsPath + '"') -WorkingDirectory $botDir
$triggerBoot = New-ScheduledTaskTrigger -AtStartup
$triggerBoot.Delay = 'PT20S'
$triggerLogon = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask `
    -TaskName 'AniTrack-WA-Bot-Boot' `
    -Description 'Auto-start AniTrack WA Bot saat PC booting (sebelum login Windows)' `
    -Action $action `
    -Trigger @($triggerBoot, $triggerLogon) `
    -Settings $settings `
    -User 'SYSTEM' `
    -RunLevel Highest `
    -Force | Out-Null

$verify = Get-ScheduledTask -TaskName 'AniTrack-WA-Bot-Boot' -ErrorAction Stop
Write-Host "[OK] Task Scheduler '$($verify.TaskName)' TERPASANG! Status: $($verify.State) (User: SYSTEM)" -ForegroundColor Green
