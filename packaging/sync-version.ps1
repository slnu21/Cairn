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
$lockPath = Join-Path $root 'src\package-lock.json'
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

# package-lock.json — 최상위 "version" 과 packages[""].version 두 자리. v0.9.0 때 여기가 어긋났다.
# 둘 다 파일 앞머리에 있고 그 뒤로는 의존성 버전이라, 처음 두 개만 바꾼다.
# 정적 [regex]::Replace 의 넷째 인자는 횟수가 아니라 RegexOptions 다 — 2 를 주면 Multiline 이 되어
# 의존성 버전 166개까지 전부 바뀐다(2026-09-18 에 실제로 그랬다). 인스턴스의 Replace(input, repl, count) 를 쓴다.
$lockRe = [regex]'(?m)^(\s*"version"\s*:\s*")[^"]+(")'
$lock = [System.IO.File]::ReadAllText($lockPath)
$lock = $lockRe.Replace($lock, "`${1}$version`${2}", 2)
[System.IO.File]::WriteAllText($lockPath, $lock, $utf8)

Write-Output "버전 $version"
Write-Output ("  package.json      {0}" -f (Get-Content $pkgPath -Raw | ConvertFrom-Json).version)
Write-Output ("  tauri.conf.json   {0}" -f (Get-Content $confPath -Raw | ConvertFrom-Json).version)
Write-Output ("  Cargo.toml        {0}" -f ((Select-String -Path $cargoPath -Pattern '^version\s*=\s*"(.+)"').Matches[0].Groups[1].Value))
# ConvertFrom-Json 은 packages 의 빈 키("")를 못 받는다(PS 5.1) — 정규식으로 읽는다
$lockVersions = [regex]::Matches([System.IO.File]::ReadAllText($lockPath), '(?m)^\s*"version"\s*:\s*"([^"]+)"') | Select-Object -First 2 | ForEach-Object { $_.Groups[1].Value }
Write-Output ("  package-lock.json {0}" -f ($lockVersions -join ' / '))
