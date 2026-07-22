param(
    [string]$OutputDirectory = (Join-Path (Split-Path -Parent $PSScriptRoot) 'backups'),
    [string]$MirrorDirectory = '',
    [string]$EncryptionCertificate = '',
    [ValidateRange(1, 3650)][int]$RetentionDays = 30,
    [switch]$KeepPlaintext
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$startedAt = Get-Date

& (Join-Path $PSScriptRoot 'backup-postgres.ps1') -OutputDirectory $OutputDirectory
if ($LASTEXITCODE -ne 0) { throw 'La creación del respaldo falló.' }

$backup = Get-ChildItem -LiteralPath $OutputDirectory -File -Filter 'mokka-lab-*.dump' |
    Where-Object { $_.LastWriteTime -ge $startedAt.AddMinutes(-1) -and $_.Name -match '^mokka-lab-[0-9]{8}-[0-9]{6}\.dump$' } |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
if (-not $backup) { throw 'No se encontró el respaldo recién generado.' }

& (Join-Path $PSScriptRoot 'test-backup-restore-postgres.ps1') -BackupFile $backup.FullName
if ($LASTEXITCODE -ne 0) { throw 'El ensayo de restauración falló.' }

$metadataPath = "$($backup.FullName).json"
$metadata = Get-Content -LiteralPath $metadataPath -Raw -Encoding UTF8 | ConvertFrom-Json
$artifact = $backup.FullName
if ($EncryptionCertificate) {
    $certificate = (Resolve-Path -LiteralPath $EncryptionCertificate).Path
    $encryptedPath = "$($backup.FullName).p7m"
    Protect-CmsMessage -LiteralPath $backup.FullName -To $certificate -OutFile $encryptedPath
    if (-not (Test-Path -LiteralPath $encryptedPath) -or (Get-Item -LiteralPath $encryptedPath).Length -lt 1024) {
        throw 'El archivo cifrado no se generó correctamente.'
    }
    $artifact = $encryptedPath
    $metadata | Add-Member -NotePropertyName encryption -NotePropertyValue 'CMS' -Force
    $metadata | Add-Member -NotePropertyName encryptedFile -NotePropertyValue ([IO.Path]::GetFileName($encryptedPath)) -Force
    $metadata | Add-Member -NotePropertyName encryptedSha256 -NotePropertyValue ((Get-FileHash -LiteralPath $encryptedPath -Algorithm SHA256).Hash) -Force
}

if ($MirrorDirectory) {
    if (-not $EncryptionCertificate) { throw 'La copia externa exige EncryptionCertificate para no transferir un respaldo sin cifrar.' }
    if (-not (Test-Path -LiteralPath $MirrorDirectory)) { New-Item -ItemType Directory -Path $MirrorDirectory | Out-Null }
    $resolvedMirror = (Resolve-Path -LiteralPath $MirrorDirectory).Path
    Copy-Item -LiteralPath $artifact -Destination $resolvedMirror
    $metadata | Add-Member -NotePropertyName mirroredAt -NotePropertyValue ((Get-Date).ToUniversalTime().ToString('o')) -Force
    $metadata | Add-Member -NotePropertyName mirrorFile -NotePropertyValue ([IO.Path]::GetFileName($artifact)) -Force
}

$metadata | ConvertTo-Json | Set-Content -LiteralPath $metadataPath -Encoding UTF8
if ($MirrorDirectory) { Copy-Item -LiteralPath $metadataPath -Destination $resolvedMirror -Force }

if ($EncryptionCertificate -and -not $KeepPlaintext) {
    Remove-Item -LiteralPath $backup.FullName -Force
}

$cutoff = (Get-Date).AddDays(-$RetentionDays)
foreach ($directory in @($OutputDirectory, $resolvedMirror) | Where-Object { $_ }) {
    Get-ChildItem -LiteralPath $directory -File |
        Where-Object { $_.LastWriteTime -lt $cutoff -and $_.Name -match '^mokka-lab-[0-9]{8}-[0-9]{6}\.dump(\.p7m|\.json)?$' } |
        Remove-Item -Force
}

Write-Host "Ciclo de respaldo verificado: $artifact"
if ($MirrorDirectory) { Write-Host "Copia cifrada externa: $resolvedMirror" }
