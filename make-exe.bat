@echo off
cd /d "%~dp0"
set "UNTS=%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
"%CSC%" /nologo /target:winexe /win32icon:unts.ico /out:"Neon Player.exe" /r:System.Windows.Forms.dll launcher.cs
if errorlevel 1 (echo Could not build Neon Player.exe & pause & exit /b 1)
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Neon Player.lnk'); $s.TargetPath=$env:UNTS+'Neon Player.exe'; $s.WorkingDirectory=$env:UNTS; $s.Save()"
rem clear away the old name
del "%UNTS%unts.exe" 2>nul
powershell -NoProfile -Command "Remove-Item ([Environment]::GetFolderPath('Desktop')+'\unts.lnk') -ErrorAction SilentlyContinue"
echo Done. There is now a Neon Player shortcut on your desktop.
pause
