# AddisBridge — PowerShell Restore Script
param(
  [Parameter(Mandatory = $true)][string]$ArchivePath,
  [string]$Destination = "."
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $ArchivePath)) {
  throw "Backup archive not found: $ArchivePath"
}

$hashFile = "$ArchivePath.sha256"
if (Test-Path $hashFile) {
  $expected = (Get-Content $hashFile).Split(' ')[0].Trim()
  $actual = (Get-FileHash -Path $ArchivePath -Algorithm SHA256).Hash
  if ($expected -ne $actual) {
    throw "SHA-256 verification failed! Expected $expected, got $actual."
  }
  Write-Output "SHA-256 archive integrity verified."
}

Expand-Archive -Path $ArchivePath -DestinationPath $Destination -Force
Write-Output "Restore completed into $Destination. Restart the AddisBridge server."
