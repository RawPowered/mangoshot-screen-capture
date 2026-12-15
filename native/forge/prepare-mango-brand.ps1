# Build Windows icon resources from MangoShot's own tracked browser icons.
# The PNG payloads are embedded directly in a standard ICO container.
param([Parameter(Mandatory=$true)][string]$SourceRoot,[Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference='Stop'
New-Item -ItemType Directory -Path $Destination -Force | Out-Null
$entries=@(foreach ($size in @(16,32,48,128)) {
 $path=Join-Path $SourceRoot "icons\icon-$size.png"
 $bytes=[IO.File]::ReadAllBytes($path)
 if ($bytes.Length -lt 24 -or [BitConverter]::ToString($bytes,0,8) -ne '89-50-4E-47-0D-0A-1A-0A') { throw "Invalid MangoShot PNG: $path" }
 $w=[int]$bytes[16]*16777216+[int]$bytes[17]*65536+[int]$bytes[18]*256+[int]$bytes[19]
 $h=[int]$bytes[20]*16777216+[int]$bytes[21]*65536+[int]$bytes[22]*256+[int]$bytes[23]
 if ($w -ne $size -or $h -ne $size) { throw "Unexpected icon dimensions: $path" }
 [pscustomobject]@{Size=$size;Bytes=$bytes}
})
# Do not change resource timestamps if the bytes already match.
function Write-ChangedBytes([string]$Path,[byte[]]$Bytes) {
 if (Test-Path -LiteralPath $Path -PathType Leaf) {
  $existing=[IO.File]::ReadAllBytes($Path)
  if ([Convert]::ToBase64String($existing) -ceq [Convert]::ToBase64String($Bytes)) { return }
 }
 [IO.File]::WriteAllBytes($Path,$Bytes)
}
$png=Join-Path $Destination 'mango-128.png'
Write-ChangedBytes $png ($entries | Where-Object Size -eq 128).Bytes
$stream=New-Object IO.MemoryStream
$writer=New-Object IO.BinaryWriter($stream)
try {
 $writer.Write([uint16]0);$writer.Write([uint16]1);$writer.Write([uint16]$entries.Count)
 $offset=6+16*$entries.Count
 foreach ($entry in $entries) {
  $writer.Write([byte]$entry.Size);$writer.Write([byte]$entry.Size)
  $writer.Write([byte]0);$writer.Write([byte]0)
  $writer.Write([uint16]1);$writer.Write([uint16]32)
  $writer.Write([uint32]$entry.Bytes.Length);$writer.Write([uint32]$offset)
  $offset+=$entry.Bytes.Length
 }
 foreach ($entry in $entries) { $writer.Write([byte[]]$entry.Bytes) }
 $writer.Flush()
 Write-ChangedBytes (Join-Path $Destination 'mango.ico') ($stream.ToArray())
} finally { $writer.Dispose();$stream.Dispose() }
