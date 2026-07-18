param(
    [Parameter(Mandatory = $true)][string]$BackupFile
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$resolvedBackup = (Resolve-Path -LiteralPath $BackupFile).Path
if ([IO.Path]::GetExtension($resolvedBackup) -ne '.sql') { throw 'El respaldo debe ser un archivo .sql.' }
$database = 'mokka_verify_' + (Get-Date -Format 'yyyyMMddHHmmss')
if ($database -notmatch '^mokka_verify_[0-9]{14}$') { throw 'Nombre temporal de verificación no seguro.' }
$containerFile = '/tmp/mokka-lab-restore-test.sql'
$created = $false

Push-Location $projectRoot
try {
    $rootPassword = (& docker compose exec -T mysql printenv MYSQL_ROOT_PASSWORD | Select-Object -Last 1).Trim()
    if (-not $rootPassword) { throw 'No se pudo leer la credencial interna del contenedor.' }
    & docker cp $resolvedBackup "mokka-lab-mysql:$containerFile"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el respaldo al contenedor.' }
    $createArgs = @('compose', 'exec', '-T', '-e', "MYSQL_PWD=$rootPassword", 'mysql', 'mysql', '-N', '-uroot', '-e', "CREATE DATABASE $database CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
    & docker $createArgs
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la base aislada de verificación.' }
    $created = $true
    $restoreArgs = @('compose', 'exec', '-T', '-e', "MYSQL_PWD=$rootPassword", 'mysql', 'mysql', '-N', '-uroot', $database, '-e', "source $containerFile")
    & docker $restoreArgs
    if ($LASTEXITCODE -ne 0) { throw 'La restauración del respaldo falló.' }
    $verifySql = "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$database' AND table_name IN ('users','orders','_prisma_migrations')"
    $verifyArgs = @('compose', 'exec', '-T', '-e', "MYSQL_PWD=$rootPassword", 'mysql', 'mysql', '-N', '-uroot', '-e', $verifySql)
    $tableCount = (& docker $verifyArgs | Select-Object -Last 1).Trim()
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
    Write-Host "Restauración aislada verificada correctamente en $database."
} finally {
    if ($created -and $database -match '^mokka_verify_[0-9]{14}$') {
        $dropArgs = @('compose', 'exec', '-T', '-e', "MYSQL_PWD=$rootPassword", 'mysql', 'mysql', '-N', '-uroot', '-e', "DROP DATABASE IF EXISTS $database")
        & docker $dropArgs 2>$null | Out-Null
    }
    & docker compose exec -T mysql sh -c 'rm -f /tmp/mokka-lab-restore-test.sql' 2>$null | Out-Null
    Pop-Location
}
