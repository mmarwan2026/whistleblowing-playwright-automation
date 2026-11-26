$orderedSmokeFiles = @(
  'tests/smoke/public/reporter-info.spec.ts',
  'tests/smoke/public/report-details.spec.ts',
  'tests/smoke/public/persons-involved.spec.ts',
  'tests/smoke/public/entities-involved.spec.ts',
  'tests/smoke/public/evidence.spec.ts',
  'tests/smoke/public/previous-reporting.spec.ts',
  'tests/smoke/public/declaration.spec.ts',
  'tests/smoke/public/full-intake-flow.spec.ts',
  'tests/smoke/public/submit-anonymous-report.spec.ts'
)

foreach ($testFile in $orderedSmokeFiles) {
  Write-Host "`nRunning $testFile" -ForegroundColor Cyan
  npx.cmd playwright test $testFile --project=chromium --workers=1
  if ($LASTEXITCODE -ne 0) {
    throw "Smoke execution stopped because $testFile failed."
  }
}
