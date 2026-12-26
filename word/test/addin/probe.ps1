[Console]::OutputEncoding = [Text.Encoding]::UTF8
$try = '$OutputEncoding=[Console]::OutputEncoding=[Text.Encoding]::UTF8; try { $a = New-Object -ComObject Berumus.AddIn; "loads: " + $a.GetCustomUI("x").Length + " " + $a.GetType().Assembly.Location } catch { "FAILS " + $_.Exception.Message }'
$k = 'HKCU:\Software\Classes\CLSID\{2EFF51DF-016D-4D8D-9DBB-C50FC0F417F8}\InprocServer32'
foreach ($n in 'plain', 'Nama Orang', "Nur'aini", ('K' + [char]0xE9 + 'v' + [char]0xF6), ([string][char]0x65E5 + [char]0x672C), 'a#b', '50%25x', 'a&b', 'a+b', 'a;b', 'a,b', 'x(1)', 'a[1]', 'a@b.c') {
  $d = Join-Path 'C:\probe' $n; New-Item -ItemType Directory -Force -LiteralPath $d | Out-Null
  Get-ChildItem C:\probe\files | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination ([Management.Automation.WildcardPattern]::Escape($d)) -ErrorAction SilentlyContinue; [IO.File]::Copy($_.FullName, [IO.Path]::Combine($d, $_.Name), $true) }
  $p = Start-Process ([IO.Path]::Combine($d, 'Berumus.exe')) /install -Wait -PassThru
  "== $n  installer $($p.ExitCode)"
  (Get-ItemProperty $k).CodeBase
  '  escaped    ' + (powershell -NoProfile -Command $try)
  Set-ItemProperty $k CodeBase ('file:///' + $d.Replace('\', '/') + '/Berumus.AddIn.dll')
  '  unescaped  ' + (powershell -NoProfile -Command $try)
  Set-ItemProperty $k CodeBase ([IO.Path]::Combine($d, 'Berumus.AddIn.dll'))
  '  plain path ' + (powershell -NoProfile -Command $try)
}
