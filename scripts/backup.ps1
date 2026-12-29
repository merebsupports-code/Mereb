# AddisBridge — PowerShell Backup Script (H2 local data + uploads archive)
param(
  [string]$BackupDir = ".\backups",
  [string]$DataDir = ".\data",
  [string]$UploadsDir = ".\uploads"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$archive = Join-Path $BackupDir "addisbridge-backup-$stamp.zip"

$items = @()
if (Test-Path $DataDir) { $items += $DataDir }
if (Test-Path $UploadsDir) { $items += $UploadsDir }

if ($items.Count -eq 0) {
  Write-Warning "No data or uploads directories found to back up."
  exit 0
}

Compress-Archive -Path $items -DestinationPath $archive -Force
$hash = (Get-FileHash -Path $archive -Algorithm SHA256).Hash
Set-Content -Path "$archive.sha256" -Value "$hash  $(Split-Path $archive -Leaf)"
Write-Output "Backup created: $archive"
Write-Output "SHA-256: $hash"
