# Runs a .cmd of this folder as a normal user:  as-user.ps1 FOLDER SCRIPT   FOLDER holds all it needs; it writes result.txt and done.txt.
# Windows ignores a user's own COM classes for administrators, and Word does not run as one.
param($there, $script, $seconds = 420)
$password = 'Eq-' + [guid]::NewGuid().ToString('N').Substring(0, 12) + '!'
$secret = ConvertTo-SecureString $password -AsPlainText -Force
if (Get-LocalUser tester -ErrorAction SilentlyContinue) { Set-LocalUser tester -Password $secret }
else { New-LocalUser tester -Password $secret | Add-LocalGroupMember -Group Users }
icacls $there /grant 'tester:(OI)(CI)F' | Out-Null
$h = 'C:\Users\tester'; $set = "set USERNAME=tester&& set USERPROFILE=$h&& set APPDATA=$h\AppData\Roaming&& set LOCALAPPDATA=$h\AppData\Local&& set TEMP=$h\AppData\Local\Temp&& set TMP=$h\AppData\Local\Temp"
Start-Process cmd.exe "/c $set&& $script" -WorkingDirectory $there -Credential (New-Object PSCredential 'tester', $secret) -LoadUserProfile
for ($i = 0; $i -lt $seconds -and -not (Test-Path $there/done.txt); $i++) { Start-Sleep 1 }
Get-Content $there/result.txt
if (-not (Test-Path $there/done.txt)) { 'not finished'; exit 1 }
