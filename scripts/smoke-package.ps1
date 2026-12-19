param(
    [Parameter(Mandatory = $true)][string]$Executable
)

$ErrorActionPreference = 'Stop'
$binary = (Resolve-Path -LiteralPath $Executable).Path
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('papa-tls-' + [Guid]::NewGuid().ToString() + '.pfx')
$key = [Security.Cryptography.RSACng]::new(2048)
$certificate = $null
try {
    $request = [Security.Cryptography.X509Certificates.CertificateRequest]::new(
        'CN=localhost', $key,
        [Security.Cryptography.HashAlgorithmName]::SHA256,
        [Security.Cryptography.RSASignaturePadding]::Pkcs1
    )
    $certificate = $request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-1), [DateTimeOffset]::UtcNow.AddHours(1))
    [IO.File]::WriteAllBytes($fixture, $certificate.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx))
    $env:ELECTRON_RUN_AS_NODE = $null
    $process = Start-Process -FilePath $binary -ArgumentList @('--smoke-test', ('--smoke-tls-pfx="{0}"' -f $fixture)) `
        -PassThru -Wait -WindowStyle Hidden
    if ($process.ExitCode -ne 0) { throw "Packaged browser smoke failed with exit code $($process.ExitCode)." }
    Write-Output 'Packaged browser smoke passed, including untrusted HTTPS certificate rejection.'
} finally {
    if ($certificate) { $certificate.Dispose() }
    $key.Dispose()
    if (Test-Path -LiteralPath $fixture) { Remove-Item -LiteralPath $fixture }
}
