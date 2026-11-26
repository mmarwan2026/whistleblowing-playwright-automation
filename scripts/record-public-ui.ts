import 'dotenv/config';
import { chromium, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { ReportDetailsFactory } from '../data/factories/ReportDetailsFactory';
import { getEnvironment } from '../config/environments';

// Values in inputs are excluded; credentials in confirmation text are redacted.
async function snapshot(page: Page, area: string, step: string, redactions: string[] = []) {
  const frames = [];
  for (const frame of page.frames()) {
    const extract = () => {
      const text = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();
      const visible = (element: Element) => {
        const style = getComputedStyle(element);
        return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
      };
      const labelText = (element: Element): string => {
        const clone = element.cloneNode(true) as Element;
        clone.querySelectorAll('input,select,textarea,button').forEach(child => child.remove());
        return text(clone.textContent);
      };
      const fieldLabel = (element: Element): string => {
        const explicit = element.getAttribute('aria-label') ||
          element.getAttribute('aria-labelledby')?.split(/\s+/).map(id => document.getElementById(id)?.textContent).join(' ') ||
          Array.from((element as HTMLInputElement).labels ?? []).map(labelText).join(' ') || element.getAttribute('title');
        if (explicit) return text(explicit);
        let current: Element | null = element;
        for (let depth = 0; current && depth < 3; depth++, current = current.parentElement) {
          const previous = current.previousElementSibling;
          if (previous?.matches('p,label,legend,h3,h4')) return labelText(previous);
        }
        return '';
      };
      const name = (element: Element): string => {
        const labelledBy = element.getAttribute('aria-labelledby');
        if (labelledBy) return text(labelledBy.split(/\s+/).map(id => document.getElementById(id)?.textContent).join(' '));
        return text(element.getAttribute('aria-label') || element.textContent || element.getAttribute('alt') || element.getAttribute('title'));
      };
      const strings = (selector: string, read = name) => [...new Set(
        Array.from(document.querySelectorAll(selector)).filter(visible).map(read).filter(Boolean)
      )];
      return {
        title: document.title,
        textBlocks: (document.body.innerText ?? '').split('\n').map(text).filter(Boolean),
        selectOptions: Array.from(document.querySelectorAll('select')).filter(visible)
          .flatMap(select => Array.from(select.options).map(option => text(option.label))),
        tooltips: strings('[role="tooltip"],[data-tooltip-content]'),
        headings: strings('h1,h2,h3,h4,h5,h6,[role="heading"]'),
        sections: strings('section[aria-label],section[aria-labelledby],[role="region"],fieldset legend,h2,h3'),
        steps: strings('[aria-label="Progress"] li,[aria-current="step"],[role="tab"],.stepper [class*="label"],.steps [class*="label"],[class*="step-title"],[class*="step-label"]'),
        labels: strings('label,legend,[aria-label]', element => text(element.getAttribute('aria-label') || labelText(element))),
        placeholders: strings('[placeholder]', element => text(element.getAttribute('placeholder'))),
        buttons: strings('button,[role="button"],input[type="submit"],input[type="button"]', element =>
          element instanceof HTMLInputElement ? text(element.value) : name(element)),
        radioOptions: strings('[role="radio"]'),
        links: strings('a[href]'),
        titles: strings('[title]', element => text(element.getAttribute('title'))),
        fields: Array.from(document.querySelectorAll('input:not([type="hidden"]),textarea,select,[contenteditable="true"],[role="textbox"],[role="combobox"]'))
          .filter(visible).map(element => ({
            id: element.id || null,
            tag: element.tagName.toLowerCase(),
            type: element.getAttribute('type'),
            name: element.getAttribute('name'),
            label: fieldLabel(element),
            placeholder: element.getAttribute('placeholder'),
            title: element.getAttribute('title'),
            required: (element as HTMLInputElement).required ?? false,
            checked: element instanceof HTMLInputElement && ['checkbox', 'radio'].includes(element.type) ? element.checked : null,
          })),
      };
    };
    // Keep tsx/esbuild's helper local to this evaluation. Never inject helpers
    // into the application's global scope: they can change application behavior.
    frames.push(await frame.evaluate<ReturnType<typeof extract>>(`(() => { const __name = target => target; return (${extract.toString()})(); })()`));
  }
  let serialized = JSON.stringify({ area, step, path: new URL(page.url()).pathname, frames });
  for (const secret of redactions.filter(Boolean)) serialized = serialized.split(secret).join('[REDACTED]');
  return JSON.parse(serialized) as { area: string; step: string; path: string; frames: typeof frames };
}

async function main() {
  const environment = getEnvironment();
  const interactive = process.argv.includes('--interactive');
  const liveReview = process.argv.includes('--live-review');
  const followUpOnly = process.argv.includes('--follow-up-only');
  const freshReport = process.argv.includes('--fresh-report');
  const output = resolve('data/ui/public-ui-text.json');
  const previous = followUpOnly ? JSON.parse(await readFile(output, 'utf8')) : undefined;
  const browser = await chromium.launch({ headless: !interactive });
  const page = await browser.newPage({ baseURL: environment.publicUrl, serviceWorkers: 'block', extraHTTPHeaders: { 'Cache-Control': 'no-cache' } });
  page.setDefaultTimeout(15000);
  const snapshots: Awaited<ReturnType<typeof snapshot>>[] = previous?.pages ?? [];
  const coverage = { landingPage: false, submitReport: false, followUpAccess: false, authenticatedFollowUp: false, confirmation: false, uploadDialog: false, ...previous?.coverage };
  const liveChecks: { requirementId: string; status: string; finding: string; step: string }[] = previous?.liveChecks ?? [];
  const redactions: string[] = [];
  let credentials = process.env.UI_REFERENCE_NUMBER && process.env.UI_ACCESS_CODE
    ? { reference: process.env.UI_REFERENCE_NUMBER, pin: process.env.UI_ACCESS_CODE } : undefined;
  const sessionPath = resolve('storage/ui-review-session.json');
  if (freshReport) credentials = undefined;
  if (liveReview && !credentials && !freshReport) {
    try { credentials = JSON.parse(await readFile(sessionPath, 'utf8')); } catch { /* No reusable QA session. */ }
  }
  if (credentials) redactions.push(credentials.reference, credentials.pin);
  const errors: string[] = [];
  const capture = async (area: string, step: string) => {
    const networkIdleReached = await page.waitForLoadState('networkidle', { timeout: 15000 }).then(() => true).catch(() => false);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: /^Loading/ }).first().waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    const recorded = await snapshot(page, area, step, redactions);
    const screenshot = `live-evidence/fresh-${step.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.png`;
    await mkdir(resolve('data/ui/live-evidence'), { recursive: true });
    await page.screenshot({ path: resolve('data/ui', screenshot), fullPage: true,
      mask: redactions.filter(Boolean).map(secret => page.getByText(secret, { exact: false })) });
    Object.assign(recorded, { capturedAt: new Date().toISOString(), sourceOrigin: new URL(page.url()).origin, screenshot, networkIdleReached });
    const existing = snapshots.findIndex(item => item.step === step && item.area === area);
    if (existing >= 0) snapshots[existing] = recorded;
    else snapshots.push(recorded);
    await save();
  };
  const save = async () => {
    await mkdir(resolve('data/ui'), { recursive: true });
    await writeFile(output, JSON.stringify({
      schemaVersion: 2, capturedAt: new Date().toISOString(), source: 'live browser DOM',
      environment: environment.name, sourceOrigin: new URL(environment.publicUrl).origin, liveReview, liveChecks,
      coverage, notes: ['Only visited states are recorded. Conditional sections require selecting each branch.',
        liveReview ? 'Live review may create one synthetic anonymous QA report to inspect confirmation and authenticated follow-up. Credentials are redacted.' : 'No report is submitted without --live-review.'],
      errors, pages: snapshots,
    }, null, 2) + '\n');
  };
  const next = async (heading: RegExp) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      try {
        await page.getByRole('heading', { name: heading }).first().waitFor({ timeout: 3000 });
        return;
      } catch (error) { if (attempt === 2) throw error; }
    }
  };
  try {
    if (!followUpOnly) {
    await page.goto(environment.publicUrl);
    await page.getByRole('link', { name: /start a new report/i }).waitFor();
    await capture('landing-page', 'Landing page');
    coverage.landingPage = true;
    if (liveReview) {
      await page.getByRole('button', { name: 'Click here to know how reports are handled', exact: true }).click();
      await page.getByRole('heading', { name: 'Handling Reports', exact: true }).waitFor();
      await capture('landing-page', 'Landing page — report handling dialog');
      await page.getByRole('button', { name: 'Close', exact: true }).click();
    }
    coverage.landingPage = true;
    await page.getByRole('link', { name: /start a new report/i }).click();
    await page.getByRole('heading', { name: 'Reporting & Confidentiality Notice', exact: true }).waitFor();
    await capture('submit-report', 'Reporting & Confidentiality Notice');
    await page.getByRole('button', { name: /Agree and Continue|Confirm and continue/i }).click();
    await page.getByRole('heading', { name: 'Reporter Information', exact: true }).waitFor();
    await capture('submit-report', 'Reporter Information — initial');
    await page.locator('#idontwishtodisclosemyidentityandwouldliketostayanonymous').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).waitFor();
    await capture('submit-report', 'Anonymity notice');
    await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
    await page.locator('#reportercategor').selectOption({ label: 'Employee' });
    await capture('submit-report', 'Reporter Information — anonymous');
    await next(/^Report Details$/);
    await page.getByRole('heading', { name: 'Report Details', exact: true }).waitFor();
    await capture('submit-report', 'Report Details');
    await page.locator('button').filter({ hasText: 'Choose the category that best describes the matter.' }).click();
    await page.locator('[role="option"]').first().waitFor();
    await capture('submit-report', 'Report Details — category options');
    await page.getByRole('option', { name: 'Conflict of interest - Commercial', exact: true }).click();
    const details = ReportDetailsFactory.default();
    await page.locator('#incidentdescrip').fill(details.incidentDescription);
    await page.locator('#howdidyoubecome').fill(details.awarenessMethod);
    await page.locator('#incidentlocatio').fill(details.location ?? 'Synthetic QA site');
    await page.locator('#incidentdate').fill(details.incidentDate);
    await page.getByRole('radio', { name: 'No', exact: true }).click();
    await next(/Individuals Involved|Person\(s\) Involved/);
    await page.getByRole('heading', { name: /Individuals Involved|Person\(s\) Involved/ }).waitFor();
    await capture('submit-report', 'Individuals Involved');
    await page.getByRole('checkbox').first().check();
    await capture('submit-report', 'Individuals Involved — unknown');
    if (liveReview) {
      await page.getByRole('checkbox').first().uncheck();
      for (const [label, value] of [['Full Name 1', 'Synthetic QA Individual'], ['Job Title 1', 'QA Analyst'], ['Company Name 1', 'Synthetic QA Company']]) {
        await page.getByRole('textbox', { name: label, exact: true }).fill(value);
      }
      await page.getByRole('button', { name: 'Add Another Individual', exact: true }).click();
      await capture('submit-report', 'Individuals Involved — saved individual');
    }
    await next(/^Entities Involved$/);
    await page.getByRole('heading', { name: 'Entities Involved', exact: true }).waitFor();
    await capture('submit-report', 'Entities Involved');
    await page.getByRole('checkbox').first().check();
    if (liveReview) {
      await page.getByRole('checkbox').first().uncheck();
      await page.getByRole('textbox', { name: 'Entity Name 1', exact: true }).fill('Synthetic QA Entity');
      await page.getByRole('combobox', { name: /How is this entity related/ }).selectOption({ index: 1 });
      await page.getByRole('button', { name: 'Add Another Entity', exact: true }).click();
      await capture('submit-report', 'Entities Involved — saved entity');
    }
    await next(/^Previous Reporting$/);
    await page.getByRole('heading', { name: 'Previous Reporting', exact: true }).waitFor();
    const answers = page.getByRole('radio');
    const count = await answers.count();
    for (let index = 0; index < count; index++) {
      await answers.nth(index).click();
      await capture('submit-report', `Previous Reporting — option ${index + 1}`);
      if (index === 0) {
        for (const answer of [/^Yes$/i, /^No$/i]) {
          const referenceAnswer = page.getByRole('radio', { name: answer });
          if (await referenceAnswer.count()) {
            await referenceAnswer.click();
            await capture('submit-report', `Previous Reporting — ${answer.source}`);
          }
        }
      }
    }
    await page.getByRole('radio', { name: /^No[, ]|first time/i }).first().click();
    await next(/Supporting Documents|^Evidence$/);
    await page.getByRole('heading', { name: /Supporting Documents|^Evidence$/ }).waitFor();
    await capture('submit-report', 'Supporting Documents');
    if (liveReview) {
      await page.getByRole('button', { name: 'Upload File', exact: true }).click();
      await page.getByRole('dialog').waitFor();
      await capture('submit-report', 'Supporting Documents — upload guidance');
      coverage.uploadDialog = true;
      const bulkChooser = page.waitForEvent('filechooser');
      await page.getByRole('dialog').getByRole('button', { name: /I Accept|Upload Files|agree/i }).click();
      const chooser = await bulkChooser;
      try {
        await chooser.setFiles([
          resolve('data/files/ui-review/ui-review-word.docx'),
          resolve('data/files/ui-review/ui-review-text.txt'),
          resolve('data/files/ui-review/ui-review-sheet.xlsx'),
        ]);
        await page.waitForFunction(() => ['uireviewword', 'uireviewtext', 'uireviewsheet'].every(name => document.body.innerText.toLowerCase().replace(/[^a-z0-9]/g, '').includes(name)), null, { timeout: 15000 }).catch(() => {});
        await capture('submit-report', 'Supporting Documents — bulk upload');
        const text = await page.locator('body').innerText();
        const normalized = text.toLowerCase().replace(/[^a-z0-9]/g, '');
        const accepted = ['uireviewword', 'uireviewtext', 'uireviewsheet'].every(name => normalized.includes(name));
        liveChecks.push({ requirementId: '13.2', status: accepted ? 'Fixed' : 'Not fixed', finding: accepted ? 'Live bulk upload displayed all three selected QA files: DOCX, TXT and XLSX.' : 'Live bulk upload did not display all three selected DOCX/TXT/XLSX files.', step: 'Supporting Documents — bulk upload' });
        if (accepted) {
          const before = await page.locator('table:visible tbody tr').count();
          await page.getByRole('button', { name: 'Upload File', exact: true }).last().click();
          const duplicateChooser = page.waitForEvent('filechooser');
          await page.getByRole('dialog').getByRole('button', { name: /I Accept|Upload Files|agree/i }).click();
          await (await duplicateChooser).setFiles(resolve('data/files/ui-review/ui-review-word.docx'));
          await page.waitForTimeout(500);
          await capture('submit-report', 'Supporting Documents — duplicate upload');
          const after = await page.locator('table:visible tbody tr').count();
          liveChecks.push({ requirementId: '13.3', status: after > before ? 'Not fixed' : 'Fixed', finding: after > before ? 'Uploading the same DOCX again added a duplicate file row.' : 'Uploading the same DOCX again did not add a duplicate file row.', step: 'Supporting Documents — duplicate upload' });
        } else {
          liveChecks.push({ requirementId: '13.3', status: 'Cannot verify', finding: 'Blocked by the failed initial upload: no file was accepted, so duplicate prevention cannot be tested meaningfully.', step: 'Supporting Documents — bulk upload' });
        }
        // The duplicate warning is dismissed below before continuing.
      } catch (error) {
        liveChecks.push({ requirementId: '13.2', status: 'Cannot verify', finding: `Upload test could not complete: ${error instanceof Error ? error.message : String(error)}`, step: 'Supporting Documents — upload guidance' });
      }
      const openDialog = page.getByRole('dialog');
      if (await openDialog.isVisible()) await openDialog.getByRole('button', { name: /cancel|close/i }).click();
    }
    await page.getByRole('checkbox').first().check();
    await next(/Declaration/);
    await page.getByRole('heading', { name: /Declaration/ }).first().waitFor();
    await capture('submit-report', 'Declaration and Consent');
    coverage.submitReport = true;
    if (liveReview && !credentials) {
      await page.getByRole('checkbox').first().check();
      await page.getByRole('checkbox').first().press('Tab');
      await page.waitForTimeout(500);
      const responsePromise = page.waitForResponse(response => response.request().method() === 'POST' && response.url().includes('/portal/v1/registration/submit'), { timeout: 30000 });
      await page.getByRole('button', { name: /^Submit$|Submit Report/i }).click();
      const response = await responsePromise;
      const result = await response.json();
      if (!response.ok() || !result.ok || !result.data?.reference || !result.data?.pin) throw new Error(`Synthetic submission failed (HTTP ${response.status()}).`);
      credentials = { reference: result.data.reference, pin: result.data.pin };
      redactions.push(credentials.reference, credentials.pin);
      await mkdir(resolve('storage'), { recursive: true });
      await writeFile(sessionPath, JSON.stringify(credentials), { mode: 0o600 });
      await page.getByRole('heading', { name: /Thank You|Report Submitted Successfully/i }).waitFor();
      await capture('submit-report', 'Report Submitted Successfully — submission confirmation');
      coverage.confirmation = true;
    }
    }
  } catch (error) {
    await capture('submit-report', 'Last reached submission state');
    errors.push(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
  try {
    await page.goto(environment.publicUrl);
    const followUpLink = page.locator('a[href="/follow-up"]');
    await followUpLink.click();
    const consent = page.getByRole('button', { name: /Agree and Continue|Confirm and continue/i });
    await page.getByRole('heading').first().waitFor();
    if (await consent.isVisible()) {
      await capture('follow-up', 'Reporting & Confidentiality Notice');
      await consent.click();
    }
    await page.getByRole('heading', { name: /Follow Up on a Report|Follow Up on a Previously Submitted Report/ }).waitFor();
    await capture('follow-up', 'Follow Up on a Report');
    coverage.followUpAccess = true;
    if (credentials) {
      await page.locator('#refid').fill(credentials.reference);
      await page.locator('#accesscode').fill(credentials.pin);
      await page.getByRole('button', { name: /Access My Report|^Access Report$/ }).click();
      await page.getByRole('heading', { name: 'Your Report', exact: true }).waitFor();
      coverage.authenticatedFollowUp = true;
      await capture('follow-up', 'Your Report');
      for (const tab of ['View Report', 'Mailbox', 'Attachment History']) {
        const control = page.getByRole('button', { name: tab === 'Attachment History' ? /Attachment? History/ : new RegExp(`^${tab}$`, 'i') });
        if (!(await control.count())) continue;
        await control.click();
        await page.waitForLoadState('domcontentloaded');
        if (tab === 'View Report') await page.locator('[data-dialog-host] .section-body').first().waitFor({ timeout: 45000 });
        await capture('follow-up', tab);
        if (tab === 'View Report') await page.locator('[data-dialog-host]').getByRole('button', { name: 'Close', exact: true }).last().click();
        if (tab === 'Mailbox' && liveReview) {
          const editor = page.frameLocator('iframe').first().locator('body[contenteditable="true"]');
          try {
            await editor.fill('Synthetic QA live UI review — editor typing check.');
            const typed = await editor.innerText();
            const ok = typed.includes('Synthetic QA live UI review');
            liveChecks.push({ requirementId: '12.7', status: ok ? 'Fixed' : 'Not fixed', finding: ok ? 'Typed into the live secure-mailbox editor and read the entered text back successfully. No message was sent.' : 'The editor did not retain typed text.', step: 'Mailbox' });
            await editor.fill('');
          } catch (error) {
            liveChecks.push({ requirementId: '12.7', status: 'Not fixed', finding: `Live mailbox editor could not accept text: ${error instanceof Error ? error.message : String(error)}`, step: 'Mailbox' });
          }
        }
      }
      coverage.authenticatedFollowUp = true;
    }
    if (interactive) {
      const terminal = createInterface({ input: process.stdin, output: process.stdout });
      console.log('Browse any page, step, dialog or conditional section. Press Enter to capture it; type done to finish.');
      try {
        while (true) {
          const step = await terminal.question('Step/section name (or done): ');
          if (step.trim().toLowerCase() === 'done') break;
          await capture('manual', step.trim() || 'Manual capture');
        }
      } finally { terminal.close(); }
    }
  } catch (error) {
    await capture('follow-up', 'Last reached follow-up state');
    errors.push(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    await save();
    await browser.close();
    console.log(`Saved ${snapshots.length} page/step snapshots to ${output}`);
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
