[Console]::OutputEncoding = [Text.Encoding]::UTF8
Copy-Item C:\Windows\System32\cscript.exe C:\probe\host.exe
Set-Content C:\probe\t.vbs 'On Error Resume Next
Set a = CreateObject("Berumus.AddIn")
If Err.Number Then
WScript.Echo "FAILS " & Hex(Err.Number) & " " & Err.Description
Else
WScript.Echo "loads " & Len(a.GetCustomUI("x")) & " " & Err.Description
End If'
function try1 { (cmd /c 'C:\probe\host.exe //nologo C:\probe\t.vbs 2>&1') -join ' ' }
$k = 'Software\Classes\CLSID\{2EFF51DF-016D-4D8D-9DBB-C50FC0F417F8}\InprocServer32'
function code($v) { $r = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey($k, $true); if ($v) { $r.SetValue('CodeBase', $v) }; $r.GetValue('CodeBase'); $r.Close() }
foreach ($n in 'Nama Orang', "Nur'aini", ('K' + [char]0xE9 + 'v' + [char]0xF6), ([string][char]0x65E5 + [char]0x672C), 'a#b', '50%25x', 'a&b', 'a+b', 'a;b', 'a,b', 'x(1)', 'a[1]', 'a@b.c', 'plain') {
  $d = "C:\probe\$n"; [void][IO.Directory]::CreateDirectory($d)
  foreach ($f in [IO.Directory]::GetFiles('C:\probe\files')) { [IO.File]::Copy($f, "$d\" + [IO.Path]::GetFileName($f), $true) }
  $i = New-Object Diagnostics.ProcessStartInfo "$d\Berumus.exe", '/install'; $i.UseShellExecute = $false
  $p = [Diagnostics.Process]::Start($i); $p.WaitForExit()
  "== $n  installer $($p.ExitCode)"
  if (Test-Path -LiteralPath "$d\error.log") { Get-Content -LiteralPath "$d\error.log" -TotalCount 3 }
  "  $(code)"
  "  escaped    $(try1)"
  $x = code ('file:///' + $d.Replace('\', '/') + '/Berumus.AddIn.dll'); "  unescaped  $(try1)"
  $x = code "$d\Berumus.AddIn.dll"; "  plain path $(try1)"
}
"== configuration beside the program"
$c = 'C:\probe\host.exe.config'
foreach ($t in '<configuration><startup><supportedRuntime version="v2.0.50727"/></startup></configuration>', '<configuration><startup useLegacyV2RuntimeActivationPolicy="true"><supportedRuntime version="v4.0"/></startup></configuration>', '<configuration><broken') { Set-Content $c $t; "  $t  $(try1)" }
Remove-Item $c
foreach ($v in 'COMPLUS_Version=v2.0.50727', 'COMPLUS_Version=v4.0.30319', 'COR_ENABLE_PROFILING=1', 'DEVPATH=C:\none') { $a, $b = $v.Split('='); [Environment]::SetEnvironmentVariable($a, $b); "  $v  $(try1)"; [Environment]::SetEnvironmentVariable($a, $null) }
