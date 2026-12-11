param(
  [Parameter(Mandatory = $true)]
  [string]$Destination,
  [switch]$RestoreTest
)

$ErrorActionPreference = 'Stop'
$volumeName = 'fuzi_app_data'
$docker = (Get-Command docker -ErrorAction Stop).Source
$destinationPath = [System.IO.Path]::GetFullPath($Destination)

if (-not (Test-Path -LiteralPath $destinationPath -PathType Container)) {
  throw "Backup destination does not exist: $destinationPath"
}

$volumeInfo = & $docker volume inspect $volumeName 2>&1
if ($LASTEXITCODE -ne 0) {
  throw "Docker volume '$volumeName' is unavailable. Start the app once before backing it up. $volumeInfo"
}

$runningAppIds = @(& $docker compose ps --status running -q app)
if ($LASTEXITCODE -ne 0) {
  throw 'Could not query the app container. Run this script from the directory containing docker-compose.yml.'
}
$wasAppRunning = $runningAppIds.Count -gt 0

$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$archiveName = "fuzi-app-data-$timestamp.tar.gz"
$archivePath = Join-Path $destinationPath $archiveName
$partialPath = "$archivePath.partial"

try {
  if ($wasAppRunning) {
    & $docker compose stop app
    if ($LASTEXITCODE -ne 0) {
      throw 'Could not stop the app for a consistent backup.'
    }
  }

  $startInfo = New-Object System.Diagnostics.ProcessStartInfo
  $startInfo.FileName = $docker
  $startInfo.Arguments = "run --rm --volume ${volumeName}:/data:ro alpine:3.22 tar -czf - -C /data ."
  $startInfo.UseShellExecute = $false
  $startInfo.CreateNoWindow = $true
  $startInfo.RedirectStandardOutput = $true
  $startInfo.RedirectStandardError = $true

  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = $startInfo
  if (-not $process.Start()) {
    throw 'Could not start the Docker volume export.'
  }
  $stderrTask = $process.StandardError.ReadToEndAsync()
  $outputFile = [System.IO.File]::Open(
    $partialPath,
    [System.IO.FileMode]::CreateNew,
    [System.IO.FileAccess]::Write,
    [System.IO.FileShare]::None
  )
  try {
    $process.StandardOutput.BaseStream.CopyTo($outputFile)
  } finally {
    $outputFile.Dispose()
  }
  $process.WaitForExit()
  $stderr = $stderrTask.Result
  if ($process.ExitCode -ne 0) {
    throw "Docker volume export failed: $stderr"
  }

  Move-Item -LiteralPath $partialPath -Destination $archivePath
  $hash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash
  Set-Content -LiteralPath "$archivePath.sha256" -Value $hash -Encoding ASCII
  Write-Output "Backup created: $archivePath"
  Write-Output "SHA-256: $hash"
} finally {
  if (Test-Path -LiteralPath $partialPath) {
    Remove-Item -LiteralPath $partialPath -Force
  }
  if ($wasAppRunning) {
    & $docker compose start app
    if ($LASTEXITCODE -ne 0) {
      throw 'Backup finished, but the app could not be restarted.'
    }
  }
}

if ($RestoreTest) {
  $expectedHash = (Get-Content -LiteralPath "$archivePath.sha256" -Raw).Trim()
  $actualHash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash
  if ($actualHash -ne $expectedHash) {
    throw 'Restore test failed: archive SHA-256 does not match its checksum.'
  }

  $testVolume = "fuzi-restore-test-$([guid]::NewGuid().ToString('N'))"
  & $docker volume create $testVolume | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw 'Restore test failed: could not create a temporary Docker volume.'
  }

  try {
    $restoreInfo = New-Object System.Diagnostics.ProcessStartInfo
    $restoreInfo.FileName = $docker
    $restoreInfo.Arguments = "run --rm -i --volume ${testVolume}:/restore alpine:3.22 sh -c `"tar -xzf - -C /restore`""
    $restoreInfo.UseShellExecute = $false
    $restoreInfo.CreateNoWindow = $true
    $restoreInfo.RedirectStandardInput = $true
    $restoreInfo.RedirectStandardOutput = $true
    $restoreInfo.RedirectStandardError = $true

    $restoreProcess = New-Object System.Diagnostics.Process
    $restoreProcess.StartInfo = $restoreInfo
    if (-not $restoreProcess.Start()) {
      throw 'Restore test failed: could not start archive extraction.'
    }
    $restoreStderrTask = $restoreProcess.StandardError.ReadToEndAsync()
    $inputFile = [System.IO.File]::OpenRead($archivePath)
    try {
      $inputFile.CopyTo($restoreProcess.StandardInput.BaseStream)
    } finally {
      $inputFile.Dispose()
      $restoreProcess.StandardInput.Close()
    }
    $restoreProcess.WaitForExit()
    $restoreStderr = $restoreStderrTask.Result
    if ($restoreProcess.ExitCode -ne 0) {
      throw "Restore test failed during extraction: $restoreStderr"
    }

    & $docker run --rm --volume "${testVolume}:/restore:ro" alpine:3.22 sh -c 'test -s /restore/documents-store.json && test -s /restore/backup-manifest.json && test -s /restore/pii-backup-records.json && test -d /restore/source-files'
    if ($LASTEXITCODE -ne 0) {
      throw 'Restore test failed: required application data files are missing.'
    }

    $appImage = @(& $docker compose images -q app | Select-Object -First 1)
    if ($LASTEXITCODE -ne 0 -or $appImage.Count -eq 0) {
      throw 'Restore test failed: could not find the built app image to validate the JSON stores.'
    }
    & $docker run --rm --volume "${testVolume}:/restore:ro" --entrypoint node $appImage[0] -e 'const fs=require("fs"); for (const file of ["documents-store.json","backup-manifest.json","pii-backup-records.json"]) JSON.parse(fs.readFileSync(`/restore/${file}`,"utf8"));'
    if ($LASTEXITCODE -ne 0) {
      throw 'Restore test failed: one or more restored JSON data files are invalid.'
    }
    Write-Output 'Restore test passed: archive extracted and required data files are present in an isolated Docker volume.'
  } finally {
    & $docker volume rm $testVolume | Out-Null
    if ($LASTEXITCODE -ne 0) {
      Write-Warning "Could not remove temporary restore-test volume '$testVolume'."
    }
  }
}
