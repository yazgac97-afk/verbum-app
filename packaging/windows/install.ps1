# Verbum - Windows installer (per-user, no admin rights needed)
# Copies the app to %LOCALAPPDATA%\Verbum\app, creates Desktop + Start Menu shortcuts that open
# Verbum in its own app window (Microsoft Edge or Google Chrome "app mode"), then launches it.
# Re-running this script updates the app files and keeps all your progress (stored in
# %LOCALAPPDATA%\Verbum\Profile).
$ErrorActionPreference = 'Stop'
$src = Join-Path $PSScriptRoot 'app'
$root = Join-Path $env:LOCALAPPDATA 'Verbum'
$dest = Join-Path $root 'app'
$profileDir = Join-Path $root 'Profile'
New-Item -ItemType Directory -Force -Path $dest, $profileDir | Out-Null
Copy-Item -Force -Recurse -Path (Join-Path $src '*') -Destination $dest

$candidates = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $browser) { throw 'Microsoft Edge or Google Chrome was not found.' }

$url = ([System.Uri](Join-Path $dest 'index.html')).AbsoluteUri
$arguments = "--app=`"$url`" --user-data-dir=`"$profileDir`" --no-first-run --no-default-browser-check --window-size=1320,880"
$shell = New-Object -ComObject WScript.Shell
$targets = @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'))
foreach ($dir in $targets) {
  $lnk = $shell.CreateShortcut((Join-Path $dir 'Verbum.lnk'))
  $lnk.TargetPath = $browser
  $lnk.Arguments = $arguments
  $lnk.WorkingDirectory = $dest
  $lnk.IconLocation = (Join-Path $dest 'verbum.ico')
  $lnk.Description = 'Verbum - Language. Thought. Influence.'
  $lnk.Save()
}
Write-Host ''
Write-Host 'Verbum kuruldu / installed.' -ForegroundColor Green
Write-Host "Kisayollar: Masaustu ve Baslat menusu.  Veriler: $profileDir"
Start-Process -FilePath $browser -ArgumentList $arguments
