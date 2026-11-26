require('dotenv').config();
const { chromium } = require('@playwright/test');
const { readFile, writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
(async () => {
  const result = { capturedAt: new Date().toISOString(), checks: [], observations: [] };
  const session = JSON.parse(await readFile(resolve('storage/ui-review-session.json'), 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  try {
    if (!process.env.STAFF_USERNAME || !process.env.STAFF_PASSWORD) throw new Error('Staff QA credentials are not configured.');
    await page.goto(process.env.STAFF_URL.replace(/\/+$/, '') + '/login');
    await page.locator('input[type="email"],input[name*="user" i],#user').first().fill(process.env.STAFF_USERNAME);
    await page.locator('input[type="password"]').first().fill(process.env.STAFF_PASSWORD);
    await page.getByRole('button', { name: /login|sign in/i }).click();
    const assessment = page.getByRole('button').filter({ hasText: 'Under Assessment' }).filter({ hasText: 'Cases' });
    await assessment.waitFor({ timeout: 25000 });
    await assessment.click();
    await page.getByRole('columnheader').first().waitFor();
    result.observations.push({ tableHeaders: await page.getByRole('columnheader').allTextContents(),
      inputs: await page.locator('input:visible').evaluateAll(es => es.map(e => ({ type: e.type, placeholder: e.placeholder, label: e.getAttribute('aria-label') }))),
      buttons: (await page.getByRole('button').allTextContents()).filter(t => /search|filter|reference/i.test(t)) });
    const searchButton = page.getByRole('button', { name: /^Search$/i }).last();
    if (await searchButton.count()) await searchButton.click();
    const search = page.locator('input[placeholder*="search" i],input[type="search"],[role="searchbox"]').last();
    if (!await search.count()) throw new Error('No searchable reference input was exposed in the staff assessment table.');
    await search.fill(session.reference);
    await search.press('Enter');
    await page.waitForTimeout(1000);
    const matchingRow = page.getByRole('row').filter({ hasText: session.reference });
    const found = await matchingRow.count();
    result.checks.push({ requirementId: '13.1', status: found ? 'Fixed' : 'Not fixed', step: 'Staff — report-reference search',
      finding: found ? 'Searched the staff Under Assessment table with the synthetic reporter reference and found a matching row. No staff record was changed.' : 'Searching the staff Under Assessment table for the synthetic reporter reference did not return a matching row.',
      matchedRowCount: found, tableHeaders: await page.getByRole('columnheader').allTextContents() });
  } catch (error) {
    result.observations.push({ path: new URL(page.url()).pathname,
      headings: await page.getByRole('heading').allTextContents(),
      alerts: await page.getByRole('alert').allTextContents(),
      buttons: (await page.getByRole('button').allTextContents()).map(value => value.trim()).filter(Boolean).slice(0, 40),
      inputs: await page.locator('input:visible').evaluateAll(es => es.map(e => ({ id: e.id, type: e.type, placeholder: e.placeholder }))) });
    const rejected = result.observations.some(item => (item.headings || []).some(text => /login failed/i.test(text)));
    result.checks.push({ requirementId: '13.1', status: 'Cannot verify', step: 'Staff — report-reference search', finding: rejected ? 'The live staff login rejected the configured QA credentials (Login failed). Reference-number visibility/search cannot be tested until valid staff access is available. No staff record was changed.' : 'Live staff reference search could not complete: ' + error.message });
  } finally {
    let output = JSON.stringify(result, null, 2);
    for (const secret of [session.reference, session.pin, process.env.STAFF_USERNAME, process.env.STAFF_PASSWORD].filter(Boolean)) output = output.split(secret).join('[REDACTED]');
    await writeFile(resolve('data/ui/staff-reference-check.json'), output + '\n');
    await browser.close();
    console.log('Saved staff reference-search result.');
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
