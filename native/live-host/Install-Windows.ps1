# Per-user registration. No elevation, auto-start, service, network or permission bypass.
[CmdletBinding(SupportsShouldProcess=$true)]
param([ValidateSet('Chrome','Edge')][string]$Browser,[ValidatePattern('^[a-p]{32}$')][string]$ExtensionId,[switch]$Uninstall,[string]$PrebuiltExe)
$ErrorActionPreference='Stop'
if (!$Browser) { $Browser=Read-Host 'Browser (Chrome or Edge)'; if ($Browser -notin @('Chrome','Edge')) { throw 'Choose Chrome or Edge.' } }
$vendor=if ($Browser -eq 'Chrome') {'Google\Chrome'} else {'Microsoft\Edge'}
$name='com.rawpowered.mangoshot_live'
$key="HKCU:\Software\$vendor\NativeMessagingHosts\$name"
$dir=Join-Path $env:LOCALAPPDATA 'MangoShot\LiveCapture'
$manifest=Join-Path $dir ("host-"+$Browser.ToLowerInvariant()+".json")
$old=if (Test-Path -LiteralPath $key) { (Get-Item -LiteralPath $key).GetValue('') } else { $null }
if ($old -and $old -ne $manifest) { throw 'An unrelated native host registration exists. Refusing to overwrite or remove it.' }
if ($Uninstall) {
 if ($PSCmdlet.ShouldProcess($key,'Remove Live Capture registration')) { if (Test-Path -LiteralPath $key) { Remove-Item -LiteralPath $key -Force }; if (Test-Path -LiteralPath $manifest) { Remove-Item -LiteralPath $manifest -Force } }
 return
}
if (!$ExtensionId) { Write-Host 'Open chrome://extensions or edge://extensions. Copy the actual MangoShot extension ID.'; $ExtensionId=Read-Host 'MangoShot extension ID' }
if ($ExtensionId -notmatch '^[a-p]{32}$') { throw 'Extension ID must contain exactly 32 characters a-p.' }
if (!$PSCmdlet.ShouldProcess($key,"Build and register local companion for $ExtensionId")) { return }
New-Item -ItemType Directory -Path $dir -Force | Out-Null
# Versioned binaries avoid overwriting a host that is currently running.
$target=Join-Path $dir ('v0.9.0-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff'))
New-Item -ItemType Directory -Path $target -Force | Out-Null
if ($PrebuiltExe) {
 $file=Get-Item -LiteralPath $PrebuiltExe
 if ($file.PSIsContainer -or $file.Name -ne 'mangoshot-live-host.exe') { throw 'Select the qualified MangoShot live host executable.' }
 Copy-Item -LiteralPath $file.FullName -Destination (Join-Path $target $file.Name)
} else { & (Join-Path $PSScriptRoot 'Build-Windows.ps1') -OutputDirectory $target }
$exe=Join-Path $target 'mangoshot-live-host.exe'
if (!(Test-Path -LiteralPath $exe)) { throw 'Build output is missing. No registration changed.' }
$doc=[ordered]@{name=$name;description='MangoShot authorized native live recording surface';path=$exe;type='stdio';allowed_origins=@("chrome-extension://$ExtensionId/")}
if (Test-Path -LiteralPath $manifest) { Copy-Item -LiteralPath $manifest -Destination ($manifest+'.previous') -Force }
[IO.File]::WriteAllText($manifest,($doc|ConvertTo-Json -Depth 5),(New-Object Text.UTF8Encoding($false)))
New-Item -Path $key -Force | Out-Null
Set-Item -LiteralPath $key -Value $manifest
Write-Host "Registered MangoShot Live Capture for $Browser. Restart browser if needed."
Write-Host 'No capture or background service was started. The companion runs only after explicit connection and consent.'
