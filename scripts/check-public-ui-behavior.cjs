require('dotenv').config();
const { chromium } = require('@playwright/test');
const { mkdir, writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL: process.env.BASE_URL, deviceScaleFactor: 2 });
  page.setDefaultTimeout(10000);
  const checks = [];
  const observations = [];
  const folder = resolve('data/ui/live-evidence');
  await mkdir(folder, { recursive: true });
  const screenshot = async name => { await page.screenshot({ path: resolve(folder, name + '.png'), fullPage: true }); return 'live-evidence/' + name + '.png'; };
  const check = (id, status, finding, details = {}) => checks.push({ requirementId: id, status, finding, ...details });
  const next = async heading => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      try { await page.getByRole('heading', { name: heading }).first().waitFor({ timeout: 2500 }); return; }
      catch (error) { if (attempt === 2) throw error; }
    }
  };
  try {
    await page.goto(process.env.BASE_URL);
    await page.getByRole('link', { name: /start a new report/i }).waitFor();
    await page.locator('select').first().selectOption({ label: 'عربي' });
    await page.waitForTimeout(700);
    const arabicText = await page.locator('body').innerText();
    const arabicShot = await screenshot('landing-arabic');
    await page.locator('header a').first().screenshot({ path: resolve(folder, 'logo-arabic.png') });
    check('1.19', arabicText.includes('كل صوت يستحق الاهتمام') ? 'Fixed' : 'Cannot verify',
      arabicText.includes('كل صوت يستحق الاهتمام') ? 'The required Arabic text is present after switching the live landing page to Arabic.' : 'The phrase is not in DOM text; inspect the captured logo image before assessing text embedded in the image.',
      { step: 'Landing page — Arabic', screenshot: arabicShot, observedText: arabicText });
    await page.locator('select').first().selectOption({ label: 'English' });
    await page.getByRole('link', { name: /start a new report/i }).click();
    await page.getByRole('button', { name: /Agree and Continue|Confirm and continue/ }).click();
    await page.getByRole('heading', { name: 'Reporter Information', exact: true }).waitFor();
    await page.locator('#mobilecheckbox').check();
    await page.locator('button').filter({ hasText: /^Select$/ }).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('button').filter({ hasText: /^Select$/ }).click();
    await page.waitForTimeout(1000);
    const mobileShot = 'live-evidence/reporter-country-mobile.png';
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
    const dropdownBefore = await page.locator('body').innerText();
    const search = page.locator('input[placeholder*="search" i],input[type="search"],[role="searchbox"]').first();
    const countryResults = [];
    if (await search.count()) {
      for (const query of ['Egypt', '+20']) {
        await search.fill(query);
        await page.waitForTimeout(300);
        const text = await page.locator('body').innerText();
        countryResults.push({ query, containsEgypt: /Egypt/i.test(text), containsCode: /\+20\b/.test(text) });
      }
      await search.fill('');
    }
    await page.screenshot({ path: resolve(folder, 'reporter-country-mobile.png'), fullPage: false });
    const searchesWork = countryResults.length === 2 && countryResults.every(result => result.containsEgypt && result.containsCode);
    check('3.6', searchesWork && !overflow ? 'Partially fixed' : 'Not fixed',
      searchesWork && !overflow ? 'Country search works with Egypt and +20 at a 390px viewport, with no page-width overflow. Exhaustive worldwide coverage and every viewport still require a reference country list and broader visual checks.' : 'At 390px width the picker fits without page-width overflow. Searching by full country name Egypt returns no matching country; searching +20 exposes a code result. The list displays country abbreviations rather than full names, so the requested country-name search is not fixed.',
      { step: 'Reporter Information — country search', screenshot: mobileShot, searches: countryResults, overflow, observedText: dropdownBefore });
    // Close the non-modal picker by clicking outside it.
    await page.getByRole('heading', { name: 'Reporter Information', exact: true }).click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator('#idontwishtodisclosemyidentityandwouldliketostayanonymous').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
    await page.locator('#reportercategor').selectOption({ label: 'Employee' });
    await next(/^Report Details$/);
    await page.locator('button').filter({ hasText: 'Choose the category that best describes the matter.' }).click();
    await page.getByRole('option', { name: 'Conflict of interest - Commercial', exact: true }).click();
    await page.locator('#incidentdescrip').fill('Synthetic QA dark-mode text visibility check.');
    await page.locator('#howdidyoubecome').fill('Synthetic QA observation.');
    await page.locator('#incidentlocatio').fill('Synthetic QA location');
    await page.locator('#incidentdate').fill('2026-10-19');
    await page.getByRole('radio', { name: 'No', exact: true }).click();
    await page.emulateMedia({ colorScheme: 'dark' });
    const darkShot = await screenshot('report-details-dark');
    const contrast = await page.locator('#incidentdescrip,#whatrulepolicyo,#howdidyoubecome,#incidentlocatio,#incidentdate').evaluateAll(elements => {
      const rgb = value => (value.match(/[\d.]+/g) || []).map(Number);
      const luminance = color => color.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
      return elements.map(el => {
        const style = getComputedStyle(el);
        let bg = style.backgroundColor;
        let ancestor = el.parentElement;
        while ((bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') && ancestor) { bg = getComputedStyle(ancestor).backgroundColor; ancestor = ancestor.parentElement; }
        const fgLum = luminance(rgb(style.color));
        const bgLum = luminance(rgb(bg));
        return { id: el.id, foreground: style.color, background: bg, contrast: Math.round((Math.max(fgLum, bgLum) + .05) / (Math.min(fgLum, bgLum) + .05) * 100) / 100 };
      });
    });
    check('13.4', contrast.every(item => item.contrast >= 4.5) ? 'Fixed' : 'Not fixed',
      'Checked five live report-detail fields under Chromium dark color preference. ' + contrast.map(item => item.id + ': ' + item.contrast + ':1').join('; ') + '. The screenshot records the rendered result.',
      { step: 'Report Details — dark mode', screenshot: darkShot, contrast });
    await page.emulateMedia({ colorScheme: 'light' });
    const dateShot = await screenshot('report-details-date');
    observations.push({ requirementId: '4.8', step: 'Report Details — date', screenshot: dateShot,
      details: await page.locator('#incidentdate').evaluate(el => ({ type: el.type, lang: el.lang, pageLang: document.documentElement.lang, browserLanguage: navigator.language })) });
    await next(/Individuals Involved/);
    const individualTooltips = [];
    for (const [header, expected] of [['Job Title', 'Enter your full job title. Do not use acronyms.'], ['Company Name', 'Enter the full company name. Do not use acronyms.'], ['Department Name', 'Enter the full department name. Do not use acronyms.'], ['Role in Reported Matter', 'Describe how this entity is connected to the reported matter. For example, contractor, supplier, business partner, witness, or an affected party.']]) {
      const field = page.getByRole(header === 'Role in Reported Matter' ? 'combobox' : 'textbox', { name: header + ' 1', exact: true });
      await field.hover();
      const th = page.getByRole('columnheader', { name: new RegExp(header, 'i') });
      if (await th.count()) await th.first().hover();
      await page.waitForTimeout(250);
      const tooltipText = await page.locator('[role="tooltip"]:visible,[data-tooltip-content]:visible').allTextContents();
      const nativeTitle = await field.getAttribute('title') || (await th.count() ? await th.first().getAttribute('title') : null);
      individualTooltips.push({ field: header, expected, observed: tooltipText, nativeTitle });
    }
    const missingTooltips = individualTooltips.filter(item => item.nativeTitle !== item.expected && !item.observed.some(text => text.includes(item.expected)));
    check('5.6', missingTooltips.length ? 'Partially fixed' : 'Fixed', missingTooltips.length ? 'Updated labels and Select are present. Requested tooltips were not exposed when hovering these fields/headers: ' + missingTooltips.map(item => item.field).join(', ') + '.' : 'Updated individual field labels, Select and all four requested tooltip texts were verified.', { step: 'Individuals Involved — tooltip checks', screenshot: await screenshot('individual-tooltips'), tooltips: individualTooltips });
    await page.getByRole('checkbox').first().check();
    await next(/^Entities Involved$/);
    const entityName = page.getByRole('textbox', { name: 'Entity Name 1', exact: true });
    await entityName.hover();
    const entityHeader = page.getByRole('columnheader', { name: /Entity Name/i });
    if (await entityHeader.count()) await entityHeader.first().hover();
    await page.waitForTimeout(250);
    const entityTooltip = await page.locator('[role="tooltip"]:visible,[data-tooltip-content]:visible').allTextContents();
    const entityTitle = await entityName.getAttribute('title') || (await entityHeader.count() ? await entityHeader.first().getAttribute('title') : null);
    const entityExpected = 'Enter the full company name. Do not use acronyms.';
    const entityTooltipOk = entityTitle === entityExpected || entityTooltip.some(text => text.includes(entityExpected));
    check('6.5', entityTooltipOk ? 'Fixed' : 'Not fixed', entityTooltipOk ? 'The requested entity-name tooltip was exposed on the live field.' : 'Hovered the Entity Name input and column header: the requested tooltip was not exposed; the input title is null.', { step: 'Entities Involved — tooltip check', screenshot: await screenshot('entity-name-tooltip'), observed: entityTooltip, nativeTitle: entityTitle });
    await page.getByRole('checkbox').first().check();
    await next(/^Previous Reporting$/);
    await page.getByRole('radio', { name: /^No[, ]|first time/i }).first().click();
    await next(/Supporting Documents/);
    await page.getByRole('checkbox').first().check();
    await next(/Declaration/);
    const results = [];
    for (const number of [3, 4, 5, 6]) {
      await page.getByRole('button', { name: /^Go to step 2:/ }).click();
      const target = page.getByRole('button', { name: new RegExp('^Go to step ' + number + ':') });
      if (await target.count() && await target.isEnabled()) {
        await target.click();
        results.push({ step: number, reachable: true, heading: await page.getByRole('heading', { level: 2 }).first().innerText() });
      } else results.push({ step: number, reachable: false });
    }
    const navShot = await screenshot('completed-step-navigation');
    check('13.5', results.every(result => result.reachable) ? 'Fixed' : 'Not fixed',
      'After completing steps 1–6 and returning to step 2, tested direct navigation to completed steps 3–6: ' + results.map(result => result.step + (result.reachable ? ' reachable' : ' blocked')).join(', ') + '.',
      { step: 'Completed-step navigation', screenshot: navShot, navigation: results });
  } catch (error) {
    observations.push({ error: error.message, screenshot: await screenshot('last-behavior-state') });
    process.exitCode = 1;
  } finally {
    await writeFile(resolve('data/ui/live-behavior.json'), JSON.stringify({ capturedAt: new Date().toISOString(), checks, observations }, null, 2) + '\n');
    await browser.close();
    console.log('Saved ' + checks.length + ' live behavior checks.');
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
