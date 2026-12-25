@echo off
rem Installs, tests and uninstalls the add-in for the user that runs this; see .github/workflows/word-addin.yml.
cd /d %~dp0
call :all > result.txt 2>&1
echo done > done.txt
exit /b

:all
whoami /groups | findstr /i "label administrators"
set F=%LOCALAPPDATA%\Programs\FormulaInk
start /wait FormulaInk-Word-Setup.exe /S
echo installer: %errorlevel%
if exist "%F%\error.log" type "%F%\error.log"
for %%S in (System32 SysWOW64) do %WINDIR%\%%S\WindowsPowerShell\v1.0\powershell.exe -NoProfile -Command "[IntPtr]::Size; $a = New-Object -ComObject FormulaInk.AddIn; $a.GetCustomUI('x').Substring(0, 60); $a.GetType().Assembly.Location; $p = New-Object -ComObject FormulaInk.Pane; 'it is ' + $p.GetType().FullName"
del host\FormulaInk.AddIn.dll host\Microsoft.Web.WebView2.*.dll
host\AddInTest.exe document
host\AddInTest.exe com
host\AddInTest.exe pane out
if exist "%LOCALAPPDATA%\FormulaInk\log.txt" type "%LOCALAPPDATA%\FormulaInk\log.txt"
start /wait "" "%F%\Uninstall.exe" /S
ping -n 8 127.0.0.1 > nul
reg query HKCU\Software\Microsoft\Office\Word\Addins\FormulaInk.AddIn > nul 2>&1 && echo FAILED still registered
if exist "%F%" (echo FAILED files left & dir /s /b "%F%") else echo nothing left
exit /b
