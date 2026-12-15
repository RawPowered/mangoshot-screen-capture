# Direct Windows qualification. No CI or GitHub Actions.
param([switch]$Installer)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Invoke-Checked {
 param([string]$Program,[string[]]$Arguments)
 & $Program @Arguments
 if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
if (!(Get-Command cargo -ErrorAction SilentlyContinue)) { throw 'Rust Cargo is required on the build machine.' }
Invoke-Checked cargo @('test','--locked','--no-default-features','--lib')
Invoke-Checked cargo @('run','--locked','--release','--no-default-features','--example','profile')
Invoke-Checked cargo @('check','--locked','--all-targets')
Invoke-Checked cargo @('build','--locked','--release')
$exe = Join-Path $PSScriptRoot 'target\release\MangoShot-Forge.exe'
Get-FileHash $exe -Algorithm SHA256
if ($Installer) {
 $iscc = Get-Command ISCC.exe -ErrorAction SilentlyContinue
 $compiler = if ($iscc) { $iscc.Source } else { Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe' }
 if (!(Test-Path $compiler)) { throw 'Inno Setup 6 compiler not found.' }
 Invoke-Checked $compiler @('installer.iss')
 Get-ChildItem dist -Filter '*.exe' | Get-FileHash -Algorithm SHA256
}
Write-Host 'Build checks passed. Interactive Windows GPU and brush latency checks remain required.'
