# Shared helpers for build-dev.ps1 and build-release.ps1, so they run on Windows and macOS
# (PowerShell 7: on a Mac, `brew install powershell`, then `pwsh ./build-dev.ps1`).

$script:OnWindows = $env:OS -eq 'Windows_NT'
$script:Phone = '192.168.1.146:5555'

# Android SDK: ANDROID_HOME / ANDROID_SDK_ROOT if set, else Android Studio's default location.
function Get-AndroidSdk {
  foreach ($candidate in @(
      $env:ANDROID_HOME,
      $env:ANDROID_SDK_ROOT,
      $(if ($script:OnWindows) { Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
        elseif ($IsMacOS) { Join-Path $HOME 'Library/Android/sdk' }
        else { Join-Path $HOME 'Android/Sdk' })
    )) {
    if ($candidate -and (Test-Path $candidate)) { return (Resolve-Path $candidate).Path }
  }
  throw 'Android SDK not found. Install it with Android Studio or set ANDROID_HOME.'
}

function Get-SdkTool([string]$sdk, [string]$name) {
  $exe = if ($script:OnWindows) { "$name.exe" } else { $name }
  if ($name -eq 'adb') { return Join-Path $sdk "platform-tools/$exe" }
  # aapt2: newest installed build-tools version.
  $bt = Get-ChildItem (Join-Path $sdk 'build-tools') -Directory |
    Sort-Object { try { [version]$_.Name } catch { [version]'0.0' } } -Descending |
    Select-Object -First 1
  if (-not $bt) { throw 'No Android build-tools installed in the SDK.' }
  return Join-Path $bt.FullName $exe
}

# Writes android/local.properties (backslashes and colons need escaping there).
function Write-LocalProperties([string]$androidDir, [string]$sdk) {
  $escaped = $sdk.Replace('\', '\\').Replace(':', '\:')
  Set-Content (Join-Path $androidDir 'local.properties') "sdk.dir=$escaped"
}

function Invoke-Gradle([string]$androidDir, [string]$task) {
  Push-Location $androidDir
  try {
    if ($script:OnWindows) { & .\gradlew.bat $task '-PreactNativeArchitectures=arm64-v8a' --console=plain }
    else {
      chmod +x ./gradlew
      & ./gradlew $task '-PreactNativeArchitectures=arm64-v8a' --console=plain
    }
  }
  finally { Pop-Location }
  if ($LASTEXITCODE -ne 0) { throw 'Gradle build failed' }
}

function Assert-ApkPackage([string]$sdk, [string]$apk, [string]$expected) {
  $pkg = & (Get-SdkTool $sdk 'aapt2') dump packagename $apk
  if ($pkg -ne $expected) { throw "Wrong package $pkg, expected $expected" }
}

function Install-OnPhone([string]$sdk, [string]$apk) {
  Write-Host '=== Install on phone ===' -ForegroundColor Yellow
  $adb = Get-SdkTool $sdk 'adb'
  & $adb connect $script:Phone | Out-Null
  & $adb -s $script:Phone install -r $apk
  if ($LASTEXITCODE -ne 0) { throw 'Install failed' }
}

# Directory link: a junction on Windows (no admin rights needed), a symlink elsewhere.
function New-DirLink([string]$link, [string]$target) {
  if ($script:OnWindows) { New-Item -ItemType Junction -Path $link -Target $target | Out-Null }
  else { New-Item -ItemType SymbolicLink -Path $link -Target $target | Out-Null }
}
