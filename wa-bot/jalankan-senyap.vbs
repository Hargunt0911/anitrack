' Jalankan AniTrack WA Bot 100% TERSEMBUNYI di background (tanpa jendela CMD & tanpa buka browser)
Set fso = CreateObject("Scripting.FileSystemObject")
Set WshShell = CreateObject("WScript.Shell")

botDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = botDir
scriptPath = botDir & "\index.js"

' Cegah jalan dobel jika bot AniTrack sudah aktif di background
alreadyRunning = False
On Error Resume Next
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
Set procs = wmi.ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'node.exe'")
For Each p In procs
  If Not IsNull(p.CommandLine) Then
    If InStr(1, p.CommandLine, scriptPath, vbTextCompare) > 0 Then
      alreadyRunning = True
      Exit For
    End If
  End If
Next
On Error GoTo 0

If Not alreadyRunning Then
  nodeExe = "C:\Program Files\nodejs\node.exe"
  If Not fso.FileExists(nodeExe) Then
    If fso.FileExists("C:\nvm4w\nodejs\node.exe") Then
      nodeExe = "C:\nvm4w\nodejs\node.exe"
    Else
      nodeExe = "node"
    End If
  End If
  ' Jalankan senyap penuh (windowStyle = 0 -> tanpa jendela CMD sama sekali)
  WshShell.Run """" & nodeExe & """ """ & scriptPath & """", 0, False
End If
