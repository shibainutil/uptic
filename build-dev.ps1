#!/usr/bin/env pwsh
# Builds and installs the DEV app (com.uptic.app.dev) from this folder's android/.
# Runs on Windows and macOS (PowerShell 7; on a Mac: `pwsh ./build-dev.ps1`).
#
# android/ here is only ever the dev variant, so Gradle keeps its cache between builds:
# no --clean, and nothing is uninstalled (that would wipe the app's data). Prebuild runs
# without --clean and only rewrites what changed. JS-only changes need no build at all:
# the dev app hot-reloads them from Metro.
param([switch]$NoInstall)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'build-common.ps1')
$root = $PSScriptRoot
$android = Join-Path $root 'android'
$sdk = Get-AndroidSdk

Set-Location $root
[Environment]::CurrentDirectory = $root

Write-Host '=== Prebuild (dev) ===' -ForegroundColor Yellow
$env:APP_VARIANT = 'development'
npx expo prebuild --platform android --no-install
if ($LASTEXITCODE -ne 0) { throw 'Prebuild failed' }
Write-LocalProperties $android $sdk
# The project-root debug.keystore is the one registered in Firebase (Google Sign-In).
Copy-Item (Join-Path $root 'debug.keystore') (Join-Path $android 'app/debug.keystore') -Force

Write-Host '=== Gradle assembleDebug ===' -ForegroundColor Yellow
Invoke-Gradle $android 'assembleDebug'

$apk = Join-Path $android 'app/build/outputs/apk/debug/app-debug.apk'
Assert-ApkPackage $sdk $apk 'com.uptic.app.dev'
Copy-Item $apk (Join-Path $root 'app-dev.apk') -Force
Remove-Item Env:APP_VARIANT -ErrorAction SilentlyContinue

if (-not $NoInstall) { Install-OnPhone $sdk $apk }
Write-Host 'Done: com.uptic.app.dev' -ForegroundColor Green
