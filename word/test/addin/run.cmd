@echo off
rem Installs, tests and uninstalls the add-in for the user that runs this; see .github/workflows/word-addin.yml.
cd /d %~dp0
call :all > result.txt 2>&1
echo done > done.txt
exit /b

:all
whoami /groups | findstr /i "label administrators"
set F=%LOCALAPPDATA%\Programs\Berumus
rem The version before the new name must make way, and its settings move along.
set OLD=%LOCALAPPDATA%\Programs\FormulaInk
if not exist FormulaInk-Word-Setup.exe goto new
start /wait FormulaInk-Word-Setup.exe /S
reg query HKCU\Software\Microsoft\Office\Word\Addins\FormulaInk.AddIn > nul 2>&1 && echo FormulaInk was there
md "%LOCALAPPDATA%\FormulaInk" 2> nul
echo favourites > "%LOCALAPPDATA%\FormulaInk\kept.txt"
reg add HKCU\Software\FormulaInk /v Language /d en /f > nul
:new
start /wait Berumus-Word-Setup.exe /S
echo installer: %errorlevel%
if exist "%OLD%" (echo FAILED FormulaInk's files left & dir /s /b "%OLD%")
for %%K in (Microsoft\Office\Word\Addins\FormulaInk.AddIn Classes\FormulaInk.AddIn Classes\FormulaInk.Pane Microsoft\Windows\CurrentVersion\Uninstall\FormulaInk FormulaInk) do reg query HKCU\Software\%%K > nul 2>&1 && echo FAILED still there: %%K
if exist FormulaInk-Word-Setup.exe (
  if exist "%LOCALAPPDATA%\Berumus\kept.txt" (echo favourites moved) else echo FAILED favourites lost
  reg query HKCU\Software\Berumus /v Language > nul 2>&1 || echo FAILED language lost
)
if exist "%F%\error.log" type "%F%\error.log"
for %%S in (System32 SysWOW64) do %WINDIR%\%%S\WindowsPowerShell\v1.0\powershell.exe -NoProfile -Command "[IntPtr]::Size; $a = New-Object -ComObject Berumus.AddIn; $a.GetCustomUI('x').Substring(0, 60); $a.GetType().Assembly.Location; $p = New-Object -ComObject Berumus.Pane; 'it is ' + $p.GetType().FullName"
del host\Berumus.AddIn.dll host\Microsoft.Web.WebView2.*.dll
host\AddInTest.exe document
host\AddInTest.exe com
host\AddInTest.exe pane out
host\AddInTest.exe activate
if exist "%LOCALAPPDATA%\Berumus\log.txt" type "%LOCALAPPDATA%\Berumus\log.txt"
start /wait "" "%F%\Uninstall.exe" /S
ping -n 8 127.0.0.1 > nul
reg query HKCU\Software\Microsoft\Office\Word\Addins\Berumus.AddIn > nul 2>&1 && echo FAILED still registered
if exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Berumus.lnk" echo FAILED shortcut left
if exist "%F%" (echo FAILED files left & dir /s /b "%F%") else echo nothing left
exit /b
