#!/usr/bin/env pwsh
# Builds and installs both apps, each from its own android/ folder (see build-dev.ps1 and
# build-release.ps1), so neither throws away the other's Gradle cache.
# Runs on Windows and macOS (PowerShell 7; on a Mac: `pwsh ./build-both.ps1`).
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'build-release.ps1')
& (Join-Path $PSScriptRoot 'build-dev.ps1')
