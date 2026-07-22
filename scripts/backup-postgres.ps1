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
$backupPath = Join-Path $resolvedOutput "mokka-lab-$stamp.dump"
$metadataPath = "$backupPath.json"
$containerFile = '/tmp/mokka-lab-backup.dump'

Push-Location $projectRoot
try {
    $postgresUser = (& docker compose exec -T postgres printenv POSTGRES_USER | Select-Object -Last 1).Trim()
    $postgresDb = (& docker compose exec -T postgres printenv POSTGRES_DB | Select-Object -Last 1).Trim()
    if (-not $postgresUser -or -not $postgresDb) { throw 'No se pudieron leer las variables PostgreSQL del contenedor.' }
    & docker compose exec -T postgres pg_dump --format=custom --no-owner --no-privileges -U $postgresUser -d $postgresDb -f $containerFile
    if ($LASTEXITCODE -ne 0) { throw 'pg_dump no pudo generar el respaldo.' }
    & docker cp "mokka-lab-postgres:$containerFile" $backupPath
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el respaldo desde PostgreSQL.' }
} finally {
    & docker compose exec -T postgres rm -f $containerFile 2>$null | Out-Null
    Pop-Location
}

$file = Get-Item -LiteralPath $backupPath
if ($file.Length -lt 1024) { throw 'El respaldo resultó vacío o incompleto.' }
$hash = Get-FileHash -LiteralPath $backupPath -Algorithm SHA256
[ordered]@{
    createdAt = (Get-Date).ToUniversalTime().ToString('o')
    engine = 'postgresql'
    database = 'mokka_lab'
    format = 'pg_dump custom'
    bytes = $file.Length
    sha256 = $hash.Hash
    restoreTested = $false
} | ConvertTo-Json | Set-Content -LiteralPath $metadataPath -Encoding UTF8

Write-Host "Respaldo PostgreSQL creado: $backupPath"
Write-Host "SHA-256: $($hash.Hash)"
Write-Host 'Ejecuta scripts/test-backup-restore-postgres.ps1 con este archivo para comprobar una restauración aislada.'
