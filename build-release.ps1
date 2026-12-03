#!/usr/bin/env pwsh
# Builds and installs the RELEASE app (com.uptic.app) from its own folder, the git worktree
# ../uptic-release, so its android/ keeps a release-only Gradle cache and the dev android/
# here is never touched. It builds the latest COMMIT on master (uncommitted changes are not
# included). Nothing is uninstalled (that would wipe the app's data).
# Runs on Windows and macOS (PowerShell 7; on a Mac: `pwsh ./build-release.ps1`).
param([switch]$NoInstall)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'build-common.ps1')
$main = $PSScriptRoot
$rel = Join-Path (Split-Path $main -Parent) 'uptic-release'
$android = Join-Path $rel 'android'
$sdk = Get-AndroidSdk

# One-time setup: the worktree, a link to node_modules, and the untracked local files.
if (-not (Test-Path $rel)) {
  Write-Host '=== Creating release worktree ===' -ForegroundColor Yellow
  git -C $main worktree add --detach $rel master
  if ($LASTEXITCODE -ne 0) { throw 'git worktree add failed' }
}
if (-not (Test-Path (Join-Path $rel 'node_modules'))) {
  New-DirLink (Join-Path $rel 'node_modules') (Join-Path $main 'node_modules')
}
foreach ($f in '.env.local', 'debug.keystore', 'credentials.json') {
  if (Test-Path (Join-Path $main $f)) { Copy-Item (Join-Path $main $f) (Join-Path $rel $f) -Force }
}

if (git -C $main status --porcelain --untracked-files=no) {
  Write-Host 'Note: uncommitted changes in the main folder are NOT part of this build.' -ForegroundColor DarkYellow
}

Write-Host '=== Updating release worktree to master ===' -ForegroundColor Yellow
git -C $rel checkout --detach master
if ($LASTEXITCODE -ne 0) { throw 'Checkout failed' }
git -C $rel log --oneline -1

Set-Location $rel
[Environment]::CurrentDirectory = $rel

Write-Host '=== Prebuild (release) ===' -ForegroundColor Yellow
Remove-Item Env:APP_VARIANT -ErrorAction SilentlyContinue
npx expo prebuild --platform android --no-install
if ($LASTEXITCODE -ne 0) { throw 'Prebuild failed' }
Write-LocalProperties $android $sdk
# The project-root debug.keystore is the one registered in Firebase (Google Sign-In).
Copy-Item (Join-Path $rel 'debug.keystore') (Join-Path $android 'app/debug.keystore') -Force

Write-Host '=== Gradle assembleRelease ===' -ForegroundColor Yellow
Invoke-Gradle $android 'assembleRelease'

$apk = Join-Path $android 'app/build/outputs/apk/release/app-release.apk'
Assert-ApkPackage $sdk $apk 'com.uptic.app'
Copy-Item $apk (Join-Path $main 'app-release.apk') -Force

Set-Location $main
[Environment]::CurrentDirectory = $main

if (-not $NoInstall) { Install-OnPhone $sdk $apk }
Write-Host 'Done: com.uptic.app' -ForegroundColor Green
