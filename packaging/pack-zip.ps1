<#
.SYNOPSIS
  Cairn 포터블 zip 생성.

.DESCRIPTION
  `npm run tauri build` 로 만든 exe, `npm run build:cli` 로 만든 CLI, 에이전트 가이드(agent\)와 안내 문서를 묶어
  release\ 아래에 zip 을 만든다.
  target 디렉터리는 머신마다 다르므로(D: 로 뺀다 — docs/pitfalls.md) src-tauri\.cargo\config.toml
  을 읽어 찾고, 없으면 기본 위치를 본다.

.EXAMPLE
  powershell -File packaging\pack-zip.ps1
#>
[CmdletBinding()]
param(
    [string]$Version
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

if (-not $Version) {
    $pkg = Get-Content (Join-Path $root 'src\package.json') -Raw | ConvertFrom-Json
    $Version = $pkg.version
}

# target 디렉터리 찾기
$cargoConfig = Join-Path $root 'src\src-tauri\.cargo\config.toml'
$targetDir = Join-Path $root 'src\src-tauri\target'
if (Test-Path $cargoConfig) {
    $line = Select-String -Path $cargoConfig -Pattern '^\s*target-dir\s*=\s*"(.+)"' | Select-Object -First 1
    if ($line) { $targetDir = $line.Matches[0].Groups[1].Value }
}

$exe = Join-Path $targetDir 'release\Cairn.exe'
if (-not (Test-Path $exe)) {
    throw "실행 파일을 찾지 못했다: $exe`n먼저 'cd src; npm run tauri build' 를 돌릴 것."
}

$stage = Join-Path $env:TEMP ("cairn-pack-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $stage -Force | Out-Null
try {
    Copy-Item $exe -Destination $stage
    Copy-Item (Join-Path $PSScriptRoot 'README-portable.md') -Destination (Join-Path $stage 'README.md')
    Copy-Item (Join-Path $root 'LICENSE') -Destination $stage -ErrorAction SilentlyContinue
    # 고지·처리방침은 빠지면 안 된다 — 없으면 멈춘다(`cd src; npm run notices`)
    foreach ($doc in 'THIRD-PARTY-NOTICES.md', 'PRIVACY.md') {
        $p = Join-Path $root $doc
        if (-not (Test-Path $p)) { throw "$doc 를 찾지 못했다: $p" }
        Copy-Item $p -Destination $stage
    }

    # 에이전트 가이드(스킬) + CLI. CLI 는 `npm run build:cli` 산출물 — 없으면 exe 처럼 멈춘다(반쪽 zip 을 내지 않는다)
    $cli = Join-Path $root 'src\dist-cli\cairn.mjs'
    if (-not (Test-Path $cli)) {
        throw "CLI 번들을 찾지 못했다: $cli`n먼저 'cd src; npm run build:cli' 를 돌릴 것."
    }
    New-Item -ItemType Directory -Path (Join-Path $stage 'cli') -Force | Out-Null
    Copy-Item $cli -Destination (Join-Path $stage 'cli')
    Copy-Item (Join-Path $PSScriptRoot 'cli\cairn.cmd') -Destination (Join-Path $stage 'cli')
    Copy-Item (Join-Path $root 'agent') -Destination (Join-Path $stage 'agent') -Recurse

    $outDir = Join-Path $root 'release'
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
    $zip = Join-Path $outDir "Cairn-v$Version-win-x64.zip"
    if (Test-Path $zip) { Remove-Item $zip -Force }
    Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip -CompressionLevel Optimal

    $sizeMb = [math]::Round((Get-Item $zip).Length / 1MB, 2)
    Write-Output "생성: $zip ($sizeMb MB)"
    Write-Output ("exe:  {0} ({1} MB)" -f $exe, [math]::Round((Get-Item $exe).Length / 1MB, 2))
}
finally {
    Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
}
