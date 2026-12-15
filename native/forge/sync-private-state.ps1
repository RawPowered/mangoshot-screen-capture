# Rule 0: store implementation-state snapshots outside the public checkout.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$files=@('SYSTEM_MAP.xml','SYSTEM_VARIABLES_MAP.xml','MILESTONE_TRACKER.md')
foreach ($name in $files) {
 $path=Join-Path $PSScriptRoot $name
 if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing Rule 0 record: $name" }
 if ((Get-Item -LiteralPath $path).Length -eq 0) { throw "Empty Rule 0 record: $name" }
 if ($name.EndsWith('.xml')) {
  $settings=New-Object System.Xml.XmlReaderSettings
  $settings.DtdProcessing=[System.Xml.DtdProcessing]::Prohibit
  $reader=[System.Xml.XmlReader]::Create($path,$settings)
  try { while ($reader.Read()) {} } finally { $reader.Dispose() }
 }
}
$revision=(git -C $PSScriptRoot rev-parse HEAD | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $revision -notmatch '^[a-f0-9]{40}$') { throw 'Cannot establish source revision.' }
$dirty=@(git -C $PSScriptRoot status --porcelain)
if ($LASTEXITCODE -ne 0) { throw 'Cannot establish checkout status.' }
$root=Join-Path $env:LOCALAPPDATA 'MangoShot\PrivateDevelopment\Forge'
$stamp=[DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffffffZ')
$snapshot=Join-Path $root ("snapshots\$stamp-"+$revision.Substring(0,12))
New-Item -ItemType Directory -Path $snapshot -Force | Out-Null
foreach ($name in $files) {
 Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination (Join-Path $snapshot $name)
}
$hashes=@(foreach ($name in $files) {
 $h=Get-FileHash -LiteralPath (Join-Path $snapshot $name) -Algorithm SHA256
 [ordered]@{file=$name;sha256=$h.Hash.ToLowerInvariant()}
})
$manifest=[ordered]@{revision=$revision;dirty=($dirty.Count -gt 0);utc=$stamp;files=$hashes}
$manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $snapshot 'snapshot.json') -Encoding UTF8
Write-Host "Rule 0 snapshot: $snapshot"
Write-Host 'Local snapshot is outside Git; it is not encrypted or an off-device backup.'
