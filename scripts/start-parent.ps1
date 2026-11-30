$ErrorActionPreference = 'Stop'

$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectDir

$Ollama = Get-Command ollama -ErrorAction SilentlyContinue
if ($Ollama) {
    $ollamaHealth = $null
    try {
        $ollamaHealth = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3
    } catch {}

    if (-not $ollamaHealth) {
        Start-Process -FilePath $Ollama.Source -ArgumentList 'serve' -WindowStyle Hidden
        Start-Sleep -Seconds 3
    }
}

$Node = Get-Command node -ErrorAction SilentlyContinue
if (-not $Node) {
    $NodeCandidates = @(
        "$env:ProgramFiles\nodejs\node.exe",
        "${env:ProgramFiles(x86)}\nodejs\node.exe",
        "$env:LOCALAPPDATA\Programs\nodejs\node.exe"
    )
    foreach ($candidate in $NodeCandidates) {
        if ($candidate -and (Test-Path $candidate)) {
            $env:Path = "$(Split-Path $candidate)\;$env:Path"
            break
        }
    }
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw 'Node.js/npm is not available. Install Node.js 20 or later and reopen Windows.'
}

npm start
