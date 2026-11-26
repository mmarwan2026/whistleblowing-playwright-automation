param([string]$OutputFolder)

$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
Set-Location $repo
if (-not $OutputFolder) {
    $OutputFolder = Join-Path $repo ('artifacts/e2e-one-by-one-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
}
$runRoot = [System.IO.Path]::GetFullPath($OutputFolder)
New-Item -ItemType Directory -Path $runRoot -Force | Out-Null
Write-Output "E2E_REPORT_FOLDER=$runRoot"
$files = @(Get-ChildItem -LiteralPath (Join-Path $repo 'tests/e2e') -File | Where-Object { $_.Name -match '^0[1-7]-.*\.e2e\.spec\.ts$' } | Sort-Object Name)
if ($files.Count -ne 7) { throw 'Expected exactly seven E2E files numbered 01 through 07.' }
$runs = @()
$combinedSuites = @()
$combinedErrors = @()
$combinedConfig = $null
$totals = @{ expected = 0; unexpected = 0; flaky = 0; skipped = 0 }
$started = [DateTime]::UtcNow
foreach ($file in $files) {
    $number = $file.Name.Substring(0, 2)
    $fileFolder = Join-Path $runRoot $number
    New-Item -ItemType Directory -Path $fileFolder -Force | Out-Null
    $env:PLAYWRIGHT_HTML_OUTPUT_DIR = Join-Path $fileFolder 'html'
    $env:PLAYWRIGHT_HTML_OPEN = 'never'
    $env:PLAYWRIGHT_JSON_OUTPUT_NAME = Join-Path $fileFolder 'results.json'
    Write-Output "START_FILE=$($file.Name)"
    & npx.cmd playwright test ("tests/e2e/" + $file.Name) --project=chromium --workers=1 --retries=0 --timeout=120000 --reporter=line,html,json --output (Join-Path $fileFolder 'evidence')
    $exitCode = $LASTEXITCODE
    $resultPath = Join-Path $fileFolder 'results.json'
    if (-not (Test-Path -LiteralPath $resultPath)) { throw "No results generated for $($file.Name). Exit: $exitCode" }
    $result = Get-Content -LiteralPath $resultPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if (-not $combinedConfig) { $combinedConfig = $result.config }
    $combinedSuites += @($result.suites)
    $combinedErrors += @($result.errors)
    foreach ($key in @('expected', 'unexpected', 'flaky', 'skipped')) { $totals[$key] += $result.stats.$key }
    $runs += [ordered]@{ file = $file.Name; exitCode = $exitCode; stats = $result.stats; htmlReport = "$number/html/index.html" }
    [System.IO.File]::WriteAllText((Join-Path $runRoot 'run-manifest.json'), (ConvertTo-Json -InputObject $runs -Depth 20), [System.Text.UTF8Encoding]::new($false))
    Write-Output "FINISHED_FILE=$($file.Name) PASSED=$($result.stats.expected) FAILED=$($result.stats.unexpected) SKIPPED=$($result.stats.skipped)"
}
$combined = [ordered]@{
    config = $combinedConfig
    suites = $combinedSuites
    errors = $combinedErrors
    stats = [ordered]@{ startTime = $started.ToString('o'); duration = ([DateTime]::UtcNow - $started).TotalMilliseconds; expected = $totals.expected; unexpected = $totals.unexpected; flaky = $totals.flaky; skipped = $totals.skipped }
}
[System.IO.File]::WriteAllText((Join-Path $runRoot 'results.json'), (ConvertTo-Json -InputObject $combined -Depth 100), [System.Text.UTF8Encoding]::new($false))
$links = @($runs | ForEach-Object { '<li><a href="../' + $_.htmlReport + '">' + [System.Net.WebUtility]::HtmlEncode($_.file) + '</a> - passed: ' + $_.stats.expected + ', failed: ' + $_.stats.unexpected + '</li>' }) -join "`n"
New-Item -ItemType Directory -Path (Join-Path $runRoot 'html') -Force | Out-Null
$index = '<!doctype html><html lang="en"><meta charset="utf-8"><title>E2E individual reports</title><style>body{font:16px system-ui;margin:32px}li{margin:16px}</style><h1>E2E 01-07: separate file reports</h1><p>Each file ran in a separate Playwright process, in numerical order.</p><ol>' + $links + '</ol></html>'
[System.IO.File]::WriteAllText((Join-Path $runRoot 'html/index.html'), $index, [System.Text.UTF8Encoding]::new($false))
& python (Join-Path $PSScriptRoot 'export-e2e-run.py') $runRoot
if ($LASTEXITCODE -ne 0) { throw 'Summary generation failed.' }
Write-Output "ALL_FILES_FINISHED=$runRoot"
if ($totals.unexpected -gt 0) { exit 1 }
