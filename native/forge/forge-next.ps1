# Forge Next: native upstream qualification and reproducible source bootstrap.
# Unmodified upstream is intentionally identifiable as PhotoCraft during evaluation.
[CmdletBinding()]
param([switch]$BuildSource,[switch]$NoLaunch,[switch]$NoVsync)
$ErrorActionPreference = 'Stop'
$version = '0.24.6'
$revision = '3d66f4ef4448acd3ff969884df052d4b8cacf2f7'
$upstream = 'https://github.com/storytold/photocraft.git'
$root = Join-Path $env:LOCALAPPDATA "MangoShot\ForgeNext\$version"
New-Item -ItemType Directory -Path $root -Force | Out-Null
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
function Invoke-Checked {
 param([string]$Program,[string[]]$Arguments)
 & $Program @Arguments
 if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
if ($BuildSource) {
 $src = Join-Path $root 'upstream-source'
 if (!(Test-Path (Join-Path $src '.git'))) {
  if (Test-Path $src) { throw "Unexpected existing source directory: $src" }
  Invoke-Checked git @('clone','--depth','1','--branch',"v$version",$upstream,$src)
 }
 Push-Location $src
 try {
  $actual = (git rev-parse HEAD | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or $actual -ne $revision) { throw 'Unexpected upstream revision; refusing to build.' }
  $changes = git status --porcelain --untracked-files=no
  if ($LASTEXITCODE -ne 0 -or $changes) { throw 'Upstream working tree is modified; refusing baseline build.' }
  Invoke-Checked cargo @('build','--locked','--release','-p','photocraft')
  $exe = Join-Path $src 'target\release\photocraft.exe'
 } finally { Pop-Location }
} else {
 $arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
 switch ($arch) {
  'AMD64' { $platform = 'x64'; $expected = '1ea07afe59fc0e750f3d6bc529fce1834fe36f7985e214e160e84cbe6300b5eb' }
  'ARM64' { $platform = 'arm64'; $expected = '4097142edec8c9ac410a45528dcce4f19daaa99efde74b0f4d66ce4d2c6618cd' }
  default { throw "Unsupported Windows architecture: $arch" }
 }
 $asset = "photocraft-$version-windows-$platform-portable.zip"
 $zip = Join-Path $root $asset
 if (!(Test-Path $zip)) {
  $partial = "$zip.download"
  Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/storytold/photocraft/releases/download/v$version/$asset" -OutFile $partial
  if ((Get-FileHash $partial -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'Downloaded archive SHA256 mismatch.' }
  Move-Item -LiteralPath $partial -Destination $zip -Force
 }
 if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'Cached archive SHA256 mismatch.' }
 # A new staging directory avoids overwriting an existing executable or user data.
 $stage = Join-Path $root ("portable-" + [Guid]::NewGuid().ToString('N'))
 Expand-Archive -LiteralPath $zip -DestinationPath $stage
 $matches = @(Get-ChildItem -LiteralPath $stage -Recurse -File -Filter 'photocraft.exe')
 if ($matches.Count -ne 1) { throw 'Expected exactly one photocraft.exe in the release archive.' }
 $exe = $matches[0].FullName
}
if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Executable missing: $exe" }
$env:PHOTOCRAFT_CONFIG_DIR = Join-Path $root 'settings'
New-Item -ItemType Directory -Path $env:PHOTOCRAFT_CONFIG_DIR -Force | Out-Null
$trace = Join-Path $root ("stroke-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.jsonl')
$mode = if ($NoVsync) { 'novsync' } else { 'autovsync' }
Write-Host "PhotoCraft upstream evaluation: $version / $revision" -ForegroundColor Cyan
Write-Host "Executable: $exe"
Write-Host "Stroke trace: $trace"
Get-FileHash -LiteralPath $exe -Algorithm SHA256
if (!$NoLaunch) {
 Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) -ArgumentList @('--new-instance','--frame-latency','1','--present-mode',$mode,'--stroke-trace',('"' + $trace + '"'))
}
