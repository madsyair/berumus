# Can a program outside the package use the add-in inside it?  Runs as a normal user, with the packages beside it.
Set-Location $PSScriptRoot
"$([Environment]::OSVersion.Version), $env:PROCESSOR_ARCHITECTURE, $(whoami)"
$keys = 'Software\Classes\Berumus.AddIn\CLSID', 'Software\Classes\CLSID\{2EFF51DF-016D-4D8D-9DBB-C50FC0F417F8}\InprocServer32', 'Software\Microsoft\Office\Word\Addins\Berumus.AddIn'
function Outside($when) {
    foreach ($k in $keys) { "  $when, seen from outside, $k : $(Test-Path "HKCU:\$k")" }
    foreach ($s in 'System32', 'SysWOW64') {
        $o = & "$env:WINDIR\$s\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "try { `$a = New-Object -ComObject Berumus.AddIn -ErrorAction Stop; 'LOADED from ' + `$a.GetType().Assembly.Location; `$p = New-Object -ComObject Berumus.Pane -ErrorAction Stop; 'pane ' + `$p.GetType().FullName } catch { 'NOT LOADED: ' + `$_.Exception.Message }"
        "  $when, $s : $o"
    }
}
# As where Word is installed
New-Item 'HKCU:\Software\Microsoft\Office\Word\Addins' -Force | Out-Null
foreach ($kind in 'plain', 'keys', 'open') {
    "== $kind"
    try {
        Add-AppxPackage "$kind.msix" -ErrorAction Stop
        $p = Get-AppxPackage Berumus.Test; "installed in $($p.InstallLocation)"
        $dll = Join-Path $p.InstallLocation 'Berumus.AddIn.dll'
        $o = powershell -NoProfile -Command "try { [Reflection.Assembly]::LoadFrom('$dll').CreateInstance('Berumus.AddIn').GetType().FullName } catch { 'refused: ' + `$_.Exception.GetBaseException().Message }"
        "  its file loaded directly: $o"
        "  signature of its file: $((Get-AuthenticodeSignature $dll).Status)"
        Invoke-CommandInDesktopPackage -PackageFamilyName $p.PackageFamilyName -AppId App -Command "$($p.InstallLocation)\Berumus.exe" -Args '/install' -ErrorAction Stop
        Start-Sleep 25
        Outside 'installed'
        Remove-AppxPackage $p.PackageFullName; Start-Sleep 3
        Outside 'removed'
    } catch { "FAILED $($_.Exception.Message)"; Get-AppxPackage Berumus.Test | Remove-AppxPackage }
    foreach ($k in 'Software\Classes\Berumus.AddIn', 'Software\Classes\Berumus.Pane', 'Software\Classes\CLSID\{2EFF51DF-016D-4D8D-9DBB-C50FC0F417F8}', 'Software\Classes\CLSID\{D15664A1-2C24-40A9-9704-24962A4D9C64}', 'Software\Microsoft\Office\Word\Addins\Berumus.AddIn') {
        Remove-Item "HKCU:\$k" -Recurse -Force -ErrorAction SilentlyContinue }
}
