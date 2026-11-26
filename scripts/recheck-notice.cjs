require('dotenv').config();
const { chromium } = require('@playwright/test');
const { readFile, writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ serviceWorkers: 'block', extraHTTPHeaders: { 'Cache-Control': 'no-cache' } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  try {
    await page.goto(process.env.BASE_URL);
    await page.getByRole('link', { name: /start a new report/i }).click();
    await page.getByRole('button', { name: /Agree and Continue|Confirm and continue/i }).waitFor();
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    const screenshot = 'live-evidence/notice-fresh-recheck.png';
    await page.screenshot({ path: resolve('data/ui', screenshot), fullPage: true });
    const frame = await page.evaluate(() => {
      const visible = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const strings = selector => Array.from(document.querySelectorAll(selector)).filter(visible).map(e => (e.innerText || e.getAttribute('aria-label') || '').trim()).filter(Boolean);
      return { title: document.title, textBlocks: document.body.innerText.split('\n').map(s => s.trim()).filter(Boolean),
        headings: strings('h1,h2,h3,h4'), sections: strings('h2,h3'), buttons: strings('button,[role="button"]'), links: strings('a'),
        titles: Array.from(document.querySelectorAll('[title]')).filter(visible).map(e => e.title), labels: strings('label'),
        fields: [], placeholders: [], steps: [] };
    });
    const capturedAt = new Date().toISOString();
    const file = resolve('data/ui/public-ui-text.json');
    const inventory = JSON.parse(await readFile(file, 'utf8'));
    const item = { area: 'submit-report', step: 'Reporting & Confidentiality Notice', path: new URL(page.url()).pathname,
      capturedAt, sourceOrigin: new URL(page.url()).origin, screenshot, frames: [frame] };
    const index = inventory.pages.findIndex(p => p.step === item.step && p.area === item.area);
    if (index < 0) inventory.pages.push(item); else inventory.pages[index] = item;
    inventory.verificationRuns ||= [];
    inventory.verificationRuns.push({ kind: 'Fresh notice recheck after user correction', capturedAt });
    inventory.capturedAt = capturedAt;
    await writeFile(file, JSON.stringify(inventory, null, 2) + '\n');
    await writeFile(resolve('data/ui/notice-recheck.json'), JSON.stringify({ capturedAt, sourceOrigin: item.sourceOrigin, path: item.path, screenshot, buttons: frame.buttons, links: frame.links, textBlocks: frame.textBlocks }, null, 2) + '\n');
    console.log(JSON.stringify({ capturedAt, origin: item.sourceOrigin, buttons: frame.buttons, links: frame.links,
      whereAppropriate: frame.textBlocks.some(t => t.includes('where appropriate')), updatedPersonalData: frame.textBlocks.some(t => t.startsWith('The platform may collect personal information')) }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
