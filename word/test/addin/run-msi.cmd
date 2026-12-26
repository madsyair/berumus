@echo off
rem Installs the MSI over FormulaInk and over the .exe, tests, upgrades and uninstalls it; see .github/workflows/installers.yml.
cd /d %~dp0
call :all > result.txt 2>&1
echo done > done.txt
exit /b

:all
whoami /groups | findstr /i "label administrators"
set P=%LOCALAPPDATA%\Programs
set F=%P%\Berumus
set S=%LOCALAPPDATA%\Berumus
set U=HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall

echo == over FormulaInk
start /wait FormulaInk-Word-Setup.exe /S
if not exist "%P%\FormulaInk" echo FAILED FormulaInk was not installed
md "%LOCALAPPDATA%\FormulaInk" 2> nul
echo favourites > "%LOCALAPPDATA%\FormulaInk\kept.txt"
reg add HKCU\Software\FormulaInk /v Language /d en /f > nul
call :msi /i Berumus-Word.msi
if exist "%P%\FormulaInk" (echo FAILED FormulaInk's files left & dir /s /b "%P%\FormulaInk")
reg query %U%\FormulaInk > nul 2>&1 && echo FAILED FormulaInk still listed
call :there
call :msi /x Berumus-Word.msi
call :gone

echo == over the .exe
start /wait Berumus-Word-Setup.exe /S
if not exist "%F%\Uninstall.exe" echo FAILED the .exe was not installed
echo stray > "%F%\web\stray.txt"
md "%S%" 2> nul
echo favourites > "%S%\kept.txt"
reg add HKCU\Software\Berumus /v Language /d en /f > nul
call :msi /i Berumus-Word.msi
if exist "%F%\web\stray.txt" echo FAILED old files left
if exist "%F%\Uninstall.exe" echo FAILED the uninstaller of the .exe left
reg query %U%\Berumus > nul 2>&1 && echo FAILED the .exe still listed
call :there
for %%F in (latinmodern-math.otf STIX2Math.otf) do if not exist "%LOCALAPPDATA%\Microsoft\Windows\Fonts\%%F" echo FAILED font %%F
for %%S in (System32 SysWOW64) do %WINDIR%\%%S\WindowsPowerShell\v1.0\powershell.exe -NoProfile -Command "[IntPtr]::Size; $a = New-Object -ComObject Berumus.AddIn; $a.GetCustomUI('x').Substring(0, 60); $p = New-Object -ComObject Berumus.Pane; 'it is ' + $p.GetType().FullName"
del host\Berumus.AddIn.dll host\Microsoft.Web.WebView2.*.dll 2> nul
host\AddInTest.exe com
host\AddInTest.exe pane out
if exist "%S%\log.txt" type "%S%\log.txt"

echo == a newer version
echo favourites > "%S%\kept.txt"
call :msi /i Newer.msi
call :there
powershell -NoProfile -Command "@(Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall | Get-ItemProperty | Where-Object DisplayName -like 'Berumus*') | ForEach-Object { 'listed: ' + $_.DisplayName + ' ' + $_.DisplayVersion }"
call :msi /x Newer.msi
call :gone
exit /b

:msi
start /wait msiexec %1 "%~dp0%2" /qn /l*v "%~dp0msi.log"
if errorlevel 1 (echo FAILED msiexec %1 %2 & powershell -NoProfile -Command "Get-Content msi.log | Select-String 'error|return value 3|CustomAction' | Select-Object -Last 30") else echo done: %1 %2
exit /b

:there
for %%F in (Berumus.exe Berumus.AddIn.dll web\index.html web\app.js web\lib\core\berumus.wasm web\lib\ocr\encoder.onnx web\lib\ocr\worker.js licences\MathJax-Apache-2.0.txt runtimes\win-x64\native\WebView2Loader.dll) do if not exist "%F%\%%F" echo FAILED missing: %%F
dir /s /b /a-d "%F%" | find /c /v ""
if not exist "%S%\kept.txt" echo FAILED favourites lost
reg query HKCU\Software\Berumus /v Language > nul 2>&1 || echo FAILED language lost
reg query HKCU\Software\Microsoft\Office\Word\Addins\Berumus.AddIn > nul 2>&1 || echo FAILED not registered
exit /b

:gone
ping -n 4 127.0.0.1 > nul
for %%K in (Microsoft\Office\Word\Addins\Berumus.AddIn Classes\Berumus.AddIn Berumus) do reg query HKCU\Software\%%K > nul 2>&1 && echo FAILED still there: %%K
if exist "%S%" echo FAILED settings left
if exist "%F%" (echo FAILED files left & dir /s /b "%F%") else echo nothing left
exit /b
