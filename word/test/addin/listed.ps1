# What Windows lists as installed from the MSI files with this upgrade code:  listed.ps1 CODE
param($code)
$installer = New-Object -ComObject WindowsInstaller.Installer
foreach ($product in $installer.RelatedProducts($code)) {
    'listed: ' + $installer.ProductInfo($product, 'InstalledProductName') + ' ' + $installer.ProductInfo($product, 'VersionString')
    foreach ($hive in 'HKCU:', 'HKLM:') { foreach ($part in 'Software', 'Software\WOW6432Node') {
        $k = Get-ItemProperty "$hive\$part\Microsoft\Windows\CurrentVersion\Uninstall\$product" -ErrorAction SilentlyContinue
        if ($k) { [Console]::WriteLine("entry in $hive\$part, SystemComponent '$($k.SystemComponent)', UninstallString $($k.UninstallString)") }
    } }
    Get-ChildItem HKLM:\Software\Microsoft\Windows\CurrentVersion\Installer\UserData -ErrorAction SilentlyContinue | ForEach-Object {
        Get-ChildItem "$($_.PSPath)\Products" -ErrorAction SilentlyContinue | ForEach-Object { Get-ItemProperty "$($_.PSPath)\InstallProperties" -ErrorAction SilentlyContinue }
    } | Where-Object DisplayName -like 'Berumus*' | ForEach-Object { [Console]::WriteLine("MSI entry $($_.DisplayName), SystemComponent '$($_.SystemComponent)'") }
}
