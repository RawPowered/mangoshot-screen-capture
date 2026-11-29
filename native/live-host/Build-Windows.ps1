# Uses the Windows .NET Framework compiler; no Rust or SDK download.
[CmdletBinding()]
param([string]$OutputDirectory = (Join-Path $PSScriptRoot 'bin'))
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Windows 10 2004+ or Windows 11 is required.' }
$version = [Environment]::OSVersion.Version
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (!(Test-Path -LiteralPath $csc)) { throw 'The Windows .NET Framework C# compiler is unavailable. Use a qualified prebuilt companion when available.' }
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$exe = Join-Path $OutputDirectory 'mangoshot-live-host.exe'
$temp = Join-Path $OutputDirectory 'mangoshot-live-host.build.exe'
if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Force }
& $csc /nologo /target:winexe /platform:anycpu /optimize+ /checked+ /reference:System.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll "/out:$temp" (Join-Path $PSScriptRoot 'LiveHost.cs')
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $temp)) { throw 'Native companion compilation failed. No registration was changed.' }
Move-Item -LiteralPath $temp -Destination $exe -Force
Get-FileHash -LiteralPath $exe -Algorithm SHA256 | Format-List
Write-Host "Compiled $exe"
