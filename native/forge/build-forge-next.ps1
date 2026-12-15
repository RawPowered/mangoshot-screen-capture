# Forge Next native derivative developer preview. No GitHub Actions.
[CmdletBinding()]
param(
 [ValidateSet('Default','WindowsInk','WinTab')][string]$Tablet='Default',
 [switch]$NoLaunch,
 [switch]$CheckOnly,
 [switch]$Qualify,
 [switch]$HoverWheel,
 [switch]$NoVsync
)
$ErrorActionPreference='Stop'
$version='0.24.6'
$revision='3d66f4ef4448acd3ff969884df052d4b8cacf2f7'
$root=Join-Path $env:LOCALAPPDATA "MangoShot\ForgeNext\$version"
$source=Join-Path $root 'mangoshot-source-preview'
$env:Path="$env:USERPROFILE\.cargo\bin;$env:Path"
New-Item -ItemType Directory -Path $root -Force | Out-Null
function Invoke-Checked {
 param([string]$Program,[string[]]$Arguments)
 & $Program @Arguments
 if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
foreach ($cmd in @('git','cargo')) {
 if (!(Get-Command $cmd -ErrorAction SilentlyContinue)) { throw "Missing $cmd. Install the Windows Rust/MSVC development prerequisites." }
}
if (!(Test-Path (Join-Path $source '.git'))) {
 if (Test-Path $source) { throw "Unexpected source directory: $source" }
 Invoke-Checked git @('clone','--depth','1','--branch',"v$version",'https://github.com/storytold/photocraft.git',$source)
}
Push-Location $source
try {
 $head=(git rev-parse HEAD | Out-String).Trim()
 if ($LASTEXITCODE -ne 0 -or $head -ne $revision) { throw 'Pinned upstream HEAD mismatch.' }
 $edits=@(
  @{
   Path='crates/ui-egui/src/panels/options_bar.rs'
   Old='set.wheel = Some(WheelScope::Bar)'
   Previous='set.wheel = Some(WheelScope::Free)'
   New='set.wheel = Some(if std::env::var_os("MANGO_FORGE_HOVER_WHEEL").as_deref() == Some(std::ffi::OsStr::new("1")) { WheelScope::Free } else { WheelScope::Bar })'
  },
  @{
   Path='apps/photocraft/src/main.rs'
   Old='let wintab = app.session.prefs().tools.tablet_input == photocraft_engine::prefs::TabletInput::WinTab;'
   New=@'
let saved_wintab = app.session.prefs().tools.tablet_input == photocraft_engine::prefs::TabletInput::WinTab;
            // MangoShot preview: override input backend for this process only.
            let wintab = if cfg!(windows) {
                match std::env::var("MANGO_FORGE_TABLET").as_deref() {
                    Ok("wintab") => true,
                    Ok("windows-ink") => false,
                    _ => saved_wintab,
                }
            } else {
                saved_wintab
            };
'@
  }
 )
 $allowed=@($edits | ForEach-Object { $_.Path })
 $changed=@(git diff --name-only HEAD)
 if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect source tree.' }
 foreach ($path in $changed) {
  if ($allowed -notcontains $path) { throw "Unexpected source modification: $path" }
 }
 $encoding=New-Object System.Text.UTF8Encoding($false)
 $lf=[string][char]10
 $crlf=[string][char]13+$lf
 foreach ($edit in $edits) {
  $relative=$edit.Path
  $path=Join-Path $source $relative
  $psi=New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName=(Get-Command git -CommandType Application).Source
  $psi.Arguments="show HEAD:$relative"
  $psi.WorkingDirectory=$source
  $psi.UseShellExecute=$false
  $psi.RedirectStandardOutput=$true
  $psi.StandardOutputEncoding=$encoding
  $proc=[System.Diagnostics.Process]::Start($psi)
  try {
   $base=$proc.StandardOutput.ReadToEnd().Replace($crlf,$lf)
   $proc.WaitForExit()
   if ($proc.ExitCode -ne 0) { throw "Cannot read pinned source: $relative" }
  } finally { $proc.Dispose() }
  $actual=[IO.File]::ReadAllText($path).Replace($crlf,$lf)
  $old=$edit.Old
  $new=$edit.New.Replace($crlf,$lf).TrimEnd([char]10)
  if ([regex]::Matches($base,[regex]::Escape($old)).Count -ne 1) { throw "Pinned anchor changed: $relative" }
  $expected=$base.Replace($old,$new)
  if ($actual -ceq $expected) { continue }
  $previous=if ($edit.ContainsKey('Previous')) { $base.Replace($old,$edit.Previous) } else { $base }
  if ($actual -cne $base -and $actual -cne $previous) { throw "Refusing to overwrite a local modification: $relative" }
  [IO.File]::WriteAllText($path,$expected,$encoding)
 }
 Invoke-Checked git @('diff','--check')
 if ($Qualify) {
  # AGENTS.md checks for the two changed crates; no CI workflows.
  Invoke-Checked cargo @('test','--locked','-p','photocraft')
  Invoke-Checked cargo @('test','--locked','-p','photocraft-ui-egui')
  Invoke-Checked cargo @('clippy','--locked','-p','photocraft','--all-targets','--','-D','warnings')
  Invoke-Checked cargo @('clippy','--locked','-p','photocraft-ui-egui','--all-targets','--','-D','warnings')
  Invoke-Checked cargo @('xtask','layers')
  Invoke-Checked cargo @('xtask','panel-commands')
  Invoke-Checked cargo @('xtask','wasm')
  Write-Host 'Selected repository checks completed; manual tablet, GPU, shortcut and wheel acceptance still required.'
 }
 if ($CheckOnly) {
  Invoke-Checked cargo @('check','--locked','-p','photocraft')
  return
 }
 Invoke-Checked cargo @('build','--locked','--release','-p','photocraft')
 $exe=Join-Path $source 'target\release\photocraft.exe'
 if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Executable missing: $exe" }
 Get-FileHash -LiteralPath $exe -Algorithm SHA256
 if (!$NoLaunch) {
  $env:PHOTOCRAFT_CONFIG_DIR=Join-Path $root 'mangoshot-source-settings'
  New-Item -ItemType Directory -Path $env:PHOTOCRAFT_CONFIG_DIR -Force | Out-Null
  $env:MANGO_FORGE_TABLET=switch ($Tablet) {
   'WinTab' { 'wintab' }
   'WindowsInk' { 'windows-ink' }
   default { '' }
  }
  $env:MANGO_FORGE_HOVER_WHEEL=if ($HoverWheel) { '1' } else { '0' }
  $mode=if ($NoVsync) { 'novsync' } else { 'autovsync' }
  $trace=Join-Path $root ("source-stroke-"+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.csv')
  Write-Host "Source preview: $exe"
  Write-Host "Tablet override: $Tablet; experimental hover wheel: $HoverWheel; trace: $trace"
  Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) -ArgumentList @('--new-instance','--frame-latency','1','--present-mode',$mode,'--stroke-trace',('"'+$trace+'"'))
 }
} finally { Pop-Location }
