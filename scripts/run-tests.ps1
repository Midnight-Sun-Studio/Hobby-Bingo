<#
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        run-tests.ps1
 * Description: Starts the Hobby Bingo site and runs the ESLint check, the unit tests and the browser tests in every installed supported browser.
 *
 * This file is part of Hobby Bingo.

.SYNOPSIS
Starts the Hobby Bingo site locally and runs every test against it.

.DESCRIPTION
1. Installs the npm packages and Playwright's browsers if they are missing.
2. Starts the site at http://localhost:4173/, unless it is already running.
3. Checks the JavaScript with ESLint.
4. Runs the unit tests in tests/unit/.
5. Runs the browser tests in tests/e2e/ in Chromium, Firefox and WebKit (Safari's engine), and in Google Chrome and Microsoft Edge when they are installed, each at phone and desktop sizes.
6. Stops the site again, unless -KeepSiteRunning is given.

It calls npm.cmd and npx.cmd rather than npm and npx, so it works even when the PowerShell execution policy blocks npm.ps1.

.PARAMETER KeepSiteRunning
Leaves the site running after the tests, so you can open it in a browser. Close its minimized Node.js window to stop it.

.PARAMETER SkipBrowserInstall
Skips the check that Playwright's browsers are installed, which saves a few seconds.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1

.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -KeepSiteRunning
#>
[CmdletBinding()]
param(
	[switch]$KeepSiteRunning,
	[switch]$SkipBrowserInstall
)

$ErrorActionPreference = 'Stop'
$SiteUrl = 'http://localhost:4173/'
$RepoRoot = Split-Path -Parent $PSScriptRoot

function Find-InstalledChannels {
	# Playwright drives the installed Chrome and Edge through these channel names.
	$candidates = [ordered]@{
		chrome = @(
			"$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
			"${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
			"$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
		)
		msedge = @(
			"$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
			"${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
		)
	}

	$installed = @()
	foreach ($channel in $candidates.Keys) {
		if ($candidates[$channel] | Where-Object { $_ -and (Test-Path $_) }) {
			$installed += $channel
		}
	}
	return $installed
}

function Test-SiteResponds {
	try {
		$response = Invoke-WebRequest -Uri $SiteUrl -UseBasicParsing -TimeoutSec 2
		return $response.StatusCode -eq 200
	}
	catch {
		return $false
	}
}

function Start-Site {
	if (Test-SiteResponds) {
		Write-Host "The site is already running at $SiteUrl" -ForegroundColor Yellow
		return $null
	}

	Write-Host "Starting the site at $SiteUrl"
	$process = Start-Process -FilePath 'node' -ArgumentList 'tests/e2e/static-server.js' -WorkingDirectory $RepoRoot -PassThru -WindowStyle Minimized

	for ($attempt = 0; $attempt -lt 30; $attempt++) {
		if (Test-SiteResponds) {
			return $process
		}
		Start-Sleep -Milliseconds 500
	}

	Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
	throw "The site did not start at $SiteUrl within 15 seconds."
}

Set-Location $RepoRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
	throw 'Node.js was not found. Install Node.js 22.22.2 or later (24.15 or later for Node.js 24) from https://nodejs.org and run this script again.'
}

# npm writes node_modules\.package-lock.json on every install, so a newer package-lock.json means the packages changed since.
$installedLock = 'node_modules\.package-lock.json'
$needsInstall = -not (Test-Path 'node_modules\@playwright\test') -or -not (Test-Path $installedLock) -or
	((Get-Item 'package-lock.json').LastWriteTime -gt (Get-Item $installedLock).LastWriteTime)
if ($needsInstall) {
	Write-Host 'Installing npm packages...'
	& npm.cmd ci
	if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
}

if (-not $SkipBrowserInstall) {
	Write-Host "Checking Playwright's browsers are installed..."
	& npx.cmd playwright install chromium firefox webkit
	if ($LASTEXITCODE -ne 0) { throw 'Installing the Playwright browsers failed.' }
}

$channels = Find-InstalledChannels
$browserList = @('Chromium', 'Firefox', 'WebKit (Safari engine)')
if ($channels -contains 'chrome') { $browserList += 'Google Chrome' }
if ($channels -contains 'msedge') { $browserList += 'Microsoft Edge' }

$siteProcess = $null
$lintExit = 1
$unitExit = 1
$browserExit = 1
$previousChannels = $env:HOBBY_BINGO_CHANNELS

try {
	$siteProcess = Start-Site

	Write-Host ''
	Write-Host '== ESLint check ==' -ForegroundColor Cyan
	& npm.cmd run lint
	$lintExit = $LASTEXITCODE

	Write-Host ''
	Write-Host '== Unit tests ==' -ForegroundColor Cyan
	& node --test 'tests/unit/**/*.test.js'
	$unitExit = $LASTEXITCODE

	Write-Host ''
	Write-Host "== Browser tests: $($browserList -join ', ') ==" -ForegroundColor Cyan
	$env:HOBBY_BINGO_CHANNELS = $channels -join ','
	& npx.cmd playwright test
	$browserExit = $LASTEXITCODE
}
finally {
	$env:HOBBY_BINGO_CHANNELS = $previousChannels

	if ($siteProcess -and -not $KeepSiteRunning) {
		Stop-Process -Id $siteProcess.Id -ErrorAction SilentlyContinue
	}
}

Write-Host ''
Write-Host '== Summary ==' -ForegroundColor Cyan
Write-Host ("ESLint check:  {0}" -f $(if ($lintExit -eq 0) { 'passed' } else { 'FAILED' }))
Write-Host ("Unit tests:    {0}" -f $(if ($unitExit -eq 0) { 'passed' } else { 'FAILED' }))
Write-Host ("Browser tests: {0}" -f $(if ($browserExit -eq 0) { 'passed' } else { 'FAILED' }))
Write-Host 'Real Safari only runs on macOS and iOS, so WebKit stands in for it on Windows.'
if ($KeepSiteRunning -and $siteProcess) {
	Write-Host "The site is still running at $SiteUrl. Close its minimized window to stop it."
}

if ($lintExit -ne 0 -or $unitExit -ne 0 -or $browserExit -ne 0) {
	exit 1
}
exit 0
