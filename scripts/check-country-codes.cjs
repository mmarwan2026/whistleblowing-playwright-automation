require('dotenv').config();
const { chromium } = require('@playwright/test');
const { writeFile } = require('node:fs/promises');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL: process.env.BASE_URL });
  try {
    await page.goto('/');
    await page.getByRole('link', { name: 'Start a new report', exact: true }).click();
    await page.getByRole('button', { name: 'Agree and Continue', exact: true }).click();
    await page.locator('#mobilecheckbox').check();
    await page.locator('button').filter({ hasText: /^Select$/ }).click();
    const searches = [];
    for (const query of ['Egypt', '+20', '+966']) {
      await page.getByRole('searchbox').fill(query);
      searches.push({ query, options: await page.locator('[role="listbox"][aria-label="Select"]').getByRole('option').allTextContents() });
    }
    const missingSaudi = !searches.find(s => s.query === '+966').options.length;
    const egyptByName = searches.find(s => s.query === 'Egypt').options.some(option => /EGY/i.test(option));
    const egyptByCode = searches.find(s => s.query === '+20').options.some(option => /\+20$/.test(option));
    const passed = egyptByName && egyptByCode && !missingSaudi;
    const check = { requirementId: '3.6', status: passed ? 'Partially fixed' : 'Not fixed', step: 'Reporter Information — country search', searches,
      finding: passed
        ? 'The sampled Egypt, +20 and +966 searches return options. Worldwide coverage and viewport behavior still require broader checks.'
        : `Egypt name search: ${egyptByName ? 'matched' : 'no match'}; +20 search: ${egyptByCode ? 'EGY-+20 matched' : 'no EGY-+20 match'}; +966 search: ${missingSaudi ? 'no match' : 'matched'}. Synthetic happy-path data uses the available +20 code; this does not resolve the country-picker defect.` };
    await writeFile('data/ui/country-code-check.json', JSON.stringify({ capturedAt: new Date().toISOString(), sourceOrigin: new URL(process.env.BASE_URL).origin, checks: [check] }, null, 2) + '\n');
    console.log('Country search evidence saved; no report submitted.');
  } finally { await browser.close(); }
})();
