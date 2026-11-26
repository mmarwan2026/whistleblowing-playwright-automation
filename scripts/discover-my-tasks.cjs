require('dotenv').config();
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: false });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(20_000);
    await page.goto(`${process.env.STAFF_URL}/login`, { waitUntil: 'domcontentloaded' });
    await page.locator('#user').fill(process.env.STAFF_USERNAME);
    await page.locator('#pass').fill(process.env.STAFF_PASSWORD);
    await page.getByRole('button', { name: 'Login', exact: true }).click();
    await page.getByText('My Workspace', { exact: true }).click();
    await page.getByText('My Tasks', { exact: true }).first().click();
    await page.getByRole('heading', { name: 'My Tasks' }).waitFor();
    await page.getByText('Loading table data', { exact: true }).first().waitFor({ state: 'hidden', timeout: 60_000 });
    if (process.argv[2]) {
      await page.getByRole('tabpanel').filter({ visible: true }).getByPlaceholder('Search...', { exact: true }).fill(process.argv[2]);
    }
    if (process.argv[3] === 'open') {
      const row = page.getByRole('tabpanel').filter({ visible: true }).getByRole('row').filter({ hasText: process.argv[2] });
      await row.getByRole('button', { name: 'Open Task', exact: true }).click();
      await page.getByRole('button', { name: 'Allegation Overview', exact: true }).waitFor({ timeout: 60_000 });
      await page.getByText(/Loading task details/).waitFor({ state: 'hidden', timeout: 60_000 });
      await page.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
      console.log('OPEN TASK', await page.locator('body').innerText());
      console.log('FIELDS', await page.locator('input, textarea, select').evaluateAll(es => es.map(e => ({tag:e.tagName,id:e.id,type:e.type,label:e.getAttribute('aria-label')}))));
      console.log('OVERVIEW MARKUP', await page.locator('[id="1513"]').evaluate(e => e.parentElement.parentElement.outerHTML));
      console.log('OVERVIEW BUTTONS', await page.locator('button').filter({ visible: true }).allTextContents());
      await page.getByRole('button', { name: 'Allegation Overview', exact: true }).click();
      await page.locator('[data-uda-name="revisedsubcateg"]').getByRole('combobox').click({ timeout: 60_000 }).catch(async error => {console.log('CATEGORY FAILURE', await page.locator('body').innerText()); throw error;});
      console.log('CATEGORIES', await page.getByRole('listbox').innerText());
      await page.getByRole('listbox').getByRole('option').first().waitFor({ timeout: 60_000 });
      console.log('LOADED CATEGORIES', await page.getByRole('listbox').innerText());
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
