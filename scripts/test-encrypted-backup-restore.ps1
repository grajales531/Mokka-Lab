param(
    [Parameter(Mandatory = $true)][string]$EncryptedBackup,
    [string]$Recipient = ''
)

$ErrorActionPreference = 'Stop'
$resolvedEncrypted = (Resolve-Path -LiteralPath $EncryptedBackup).Path
if (-not $resolvedEncrypted.EndsWith('.dump.p7m', [StringComparison]::OrdinalIgnoreCase)) { throw 'El respaldo cifrado debe terminar en .dump.p7m.' }
$temporary = Join-Path ([IO.Path]::GetTempPath()) ("mokka-restore-{0}.dump" -f [guid]::NewGuid().ToString('N'))

try {
    $content = if ($Recipient) {
        Unprotect-CmsMessage -LiteralPath $resolvedEncrypted -To $Recipient
    } else {
        Unprotect-CmsMessage -LiteralPath $resolvedEncrypted
    }
    [IO.File]::WriteAllText($temporary, [string]$content, [Text.UTF8Encoding]::new($false))
    if ((Get-Item -LiteralPath $temporary).Length -lt 1024) { throw 'El respaldo descifrado está vacío o incompleto.' }
    & (Join-Path $PSScriptRoot 'test-backup-restore-postgres.ps1') -BackupFile $temporary
    if ($LASTEXITCODE -ne 0) { throw 'El ensayo del respaldo descifrado falló.' }
    Write-Host 'El respaldo cifrado fue descifrado y restaurado correctamente en una base aislada.'
} finally {
    Remove-Item -LiteralPath $temporary -Force -ErrorAction SilentlyContinue
}
