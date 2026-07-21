param(
    [string]$OutputDirectory = (Join-Path (Split-Path -Parent $PSScriptRoot) 'backups')
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath $OutputDirectory)) {
    New-Item -ItemType Directory -Path $OutputDirectory | Out-Null
}
$resolvedOutput = (Resolve-Path -LiteralPath $OutputDirectory).Path
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupPath = Join-Path $resolvedOutput "mokka-lab-$stamp.sql"
$metadataPath = "$backupPath.json"
$containerFile = '/tmp/mokka-lab-backup.sql'

Push-Location $projectRoot
try {
    & docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --routines --triggers --events --set-gtid-purged=OFF "$MYSQL_DATABASE" > /tmp/mokka-lab-backup.sql'
    if ($LASTEXITCODE -ne 0) { throw 'mysqldump no pudo generar el respaldo.' }
    & docker cp "mokka-lab-mysql:$containerFile" $backupPath
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el respaldo desde MySQL.' }
} finally {
    & docker compose exec -T mysql sh -c 'rm -f /tmp/mokka-lab-backup.sql' 2>$null | Out-Null
    Pop-Location
}

$file = Get-Item -LiteralPath $backupPath
if ($file.Length -lt 1024) { throw 'El respaldo resultó vacío o incompleto.' }
$hash = Get-FileHash -LiteralPath $backupPath -Algorithm SHA256
[ordered]@{
    createdAt = (Get-Date).ToUniversalTime().ToString('o')
    database = 'mokka_lab'
    bytes = $file.Length
    sha256 = $hash.Hash
    restoreTested = $false
} | ConvertTo-Json | Set-Content -LiteralPath $metadataPath -Encoding UTF8

Write-Host "Respaldo creado: $backupPath"
Write-Host "SHA-256: $($hash.Hash)"
Write-Host 'Ejecuta scripts/test-backup-restore.ps1 con este archivo para comprobar una restauración aislada.'
