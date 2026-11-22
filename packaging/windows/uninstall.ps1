# Verbum - remove shortcuts and app files. Your learning data is kept unless you pass -DeleteData.
param([switch]$DeleteData)
$root = Join-Path $env:LOCALAPPDATA 'Verbum'
foreach ($p in @((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Verbum.lnk'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Verbum.lnk'))) { if (Test-Path $p) { Remove-Item -Force $p } }
if (Test-Path (Join-Path $root 'app')) { Remove-Item -Recurse -Force (Join-Path $root 'app') }
if ($DeleteData -and (Test-Path $root)) { Remove-Item -Recurse -Force $root }
Write-Host 'Verbum kaldirildi / removed.'
