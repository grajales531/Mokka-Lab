param(
    [Parameter(Mandatory = $true)][string]$BackupFile
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$resolvedBackup = (Resolve-Path -LiteralPath $BackupFile).Path
if ([IO.Path]::GetExtension($resolvedBackup) -ne '.dump') { throw 'El respaldo debe ser un archivo .dump de pg_dump.' }
$database = 'mokka_verify_' + (Get-Date -Format 'yyyyMMddHHmmss')
if ($database -notmatch '^mokka_verify_[0-9]{14}$') { throw 'Nombre temporal de verificación no seguro.' }
$containerFile = '/tmp/mokka-lab-restore-test.dump'
$created = $false

Push-Location $projectRoot
try {
    $postgresUser = (& docker compose exec -T postgres printenv POSTGRES_USER | Select-Object -Last 1).Trim()
    if (-not $postgresUser) { throw 'No se pudo leer POSTGRES_USER del contenedor.' }
    & docker cp $resolvedBackup "mokka-lab-postgres:$containerFile"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el respaldo al contenedor.' }
    & docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U $postgresUser -d postgres -c "CREATE DATABASE $database"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la base aislada de verificación.' }
    $created = $true
    & docker compose exec -T postgres pg_restore --exit-on-error --no-owner --no-privileges -U $postgresUser -d $database $containerFile
    if ($LASTEXITCODE -ne 0) { throw 'La restauración del respaldo falló.' }
    $verifySql = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('users','orders','_prisma_migrations')"
    $tableCount = (& docker compose exec -T postgres psql -tA -U $postgresUser -d $database -c $verifySql | Select-Object -Last 1).Trim()
    if ($tableCount -ne '3') { throw 'La restauración no contiene las tablas críticas esperadas.' }
    $metadataPath = "$resolvedBackup.json"
    if (Test-Path -LiteralPath $metadataPath) {
        $metadata = Get-Content -LiteralPath $metadataPath -Raw | ConvertFrom-Json
        $actualHash = (Get-FileHash -LiteralPath $resolvedBackup -Algorithm SHA256).Hash
        if ($metadata.sha256 -ne $actualHash) { throw 'El hash del respaldo no coincide con su manifiesto.' }
        $metadata.restoreTested = $true
        $metadata | Add-Member -NotePropertyName restoreTestedAt -NotePropertyValue ((Get-Date).ToUniversalTime().ToString('o')) -Force
        $metadata | ConvertTo-Json | Set-Content -LiteralPath $metadataPath -Encoding UTF8
    }
    Write-Host "Restauración PostgreSQL aislada verificada correctamente en $database."
} finally {
    if ($created -and $database -match '^mokka_verify_[0-9]{14}$') {
        & docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U $postgresUser -d postgres -c "DROP DATABASE IF EXISTS $database" 2>$null | Out-Null
    }
    & docker compose exec -T postgres rm -f $containerFile 2>$null | Out-Null
    Pop-Location
}
