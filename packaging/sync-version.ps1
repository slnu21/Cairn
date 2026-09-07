<#
.SYNOPSIS
  버전 단일원(src/package.json)을 tauri.conf.json · Cargo.toml 에 맞춘다.

.DESCRIPTION
  버전이 세 군데에 있으면 언젠가 어긋난다. package.json 을 진실로 두고 나머지를 따라가게 한다.
  -Set 을 주면 package.json 부터 바꾸고 나머지를 맞춘다.

.EXAMPLE
  powershell -File packaging\sync-version.ps1 -Set 0.2.0
  powershell -File packaging\sync-version.ps1          # package.json 기준으로 동기화만
#>
[CmdletBinding()]
param(
    [string]$Set
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pkgPath = Join-Path $root 'src\package.json'
$confPath = Join-Path $root 'src\src-tauri\tauri.conf.json'
$cargoPath = Join-Path $root 'src\src-tauri\Cargo.toml'
$utf8 = New-Object System.Text.UTF8Encoding($false)

if ($Set) {
    if ($Set -notmatch '^\d+\.\d+\.\d+$') { throw "버전은 SemVer 여야 한다: $Set" }
    $raw = [System.IO.File]::ReadAllText($pkgPath)
    $raw = [regex]::Replace($raw, '(?m)^(\s*"version"\s*:\s*")[^"]+(")', "`${1}$Set`${2}", 1)
    [System.IO.File]::WriteAllText($pkgPath, $raw, $utf8)
}

$version = (Get-Content $pkgPath -Raw | ConvertFrom-Json).version
if (-not $version) { throw "package.json 에서 버전을 읽지 못했다" }

# tauri.conf.json — 최상위 "version"
$conf = [System.IO.File]::ReadAllText($confPath)
$conf = [regex]::Replace($conf, '(?m)^(\s*"version"\s*:\s*")[^"]+(")', "`${1}$version`${2}", 1)
[System.IO.File]::WriteAllText($confPath, $conf, $utf8)

# Cargo.toml — [package] 아래 첫 version
$cargo = [System.IO.File]::ReadAllText($cargoPath)
$cargo = [regex]::Replace($cargo, '(?m)^(version\s*=\s*")[^"]+(")', "`${1}$version`${2}", 1)
[System.IO.File]::WriteAllText($cargoPath, $cargo, $utf8)

Write-Output "버전 $version"
Write-Output ("  package.json      {0}" -f (Get-Content $pkgPath -Raw | ConvertFrom-Json).version)
Write-Output ("  tauri.conf.json   {0}" -f (Get-Content $confPath -Raw | ConvertFrom-Json).version)
Write-Output ("  Cargo.toml        {0}" -f ((Select-String -Path $cargoPath -Pattern '^version\s*=\s*"(.+)"').Matches[0].Groups[1].Value))
