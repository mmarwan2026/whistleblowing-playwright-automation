require('dotenv').config();
const { chromium } = require('@playwright/test');
const { writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ baseURL: process.env.BASE_URL });
  p.setDefaultTimeout(12000);
  const result = { capturedAt: new Date().toISOString(), checks: [], observations: [] };
  const next = async name => {
    for (let n = 0; n < 3; n++) {
      await p.getByRole('button', { name: 'Next', exact: true }).click();
      try { await p.getByRole('heading', { name }).first().waitFor({ timeout: 2500 }); return; }
      catch (error) { if (n === 2) throw error; }
    }
  };
  const capture = async name => {
    const screenshot = 'live-evidence/' + name + '.png';
    await p.screenshot({ path: resolve('data/ui', screenshot), fullPage: true });
    return { screenshot, observedText: await p.locator('body').innerText(), tableRows: await p.locator('table:visible tbody tr').allTextContents() };
  };
  const upload = async files => {
    await p.getByRole('button', { name: 'Upload File', exact: true }).last().click();
    const pending = p.waitForEvent('filechooser');
    await p.getByRole('dialog').getByRole('button', { name: 'Upload Files', exact: true }).click();
    const chooser = await pending;
    await chooser.setFiles(files);
  };
  try {
    await p.goto(process.env.BASE_URL);
    await p.getByRole('link', { name: /start a new report/i }).click();
    await p.getByRole('button', { name: /Agree and Continue/ }).click();
    await p.locator('#idontwishtodisclosemyidentityandwouldliketostayanonymous').check();
    await p.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click();
    await p.locator('#reportercategor').selectOption({ label: 'Employee' });
    await next(/^Report Details$/);
    await p.locator('button').filter({ hasText: 'Choose the category that best describes the matter.' }).click();
    await p.getByRole('option', { name: 'Conflict of interest - Commercial', exact: true }).click();
    await p.locator('#incidentdescrip').fill('Synthetic QA valid-file upload verification.');
    await p.locator('#howdidyoubecome').fill('Synthetic QA observation.');
    await p.locator('#incidentlocatio').fill('Synthetic QA site');
    await p.locator('#incidentdate').fill('2026-10-19');
    await p.getByRole('radio', { name: 'No', exact: true }).click();
    await next(/Individuals Involved/);
    await p.getByRole('checkbox').first().check();
    await next(/^Entities Involved$/);
    await p.getByRole('checkbox').first().check();
    await next(/^Previous Reporting$/);
    await p.getByRole('radio', { name: /^No[, ]|first time/i }).first().click();
    await next(/Supporting Documents/);
    const files = ['ui-review-word.docx', 'ui-review-text.txt', 'ui-review-sheet.xlsx'].map(f => resolve('data/files/ui-review', f));
    await upload(files);
    await p.waitForFunction(() => ['uireviewword', 'uireviewtext', 'uireviewsheet'].every(f => document.body.innerText.toLowerCase().replace(/[^a-z0-9]/g, '').includes(f)), null, { timeout: 15000 }).catch(() => {});
    const bulk = await capture('valid-bulk-upload');
    const normalized = bulk.observedText.toLowerCase().replace(/[^a-z0-9]/g, '');
    const accepted = ['uireviewword', 'uireviewtext', 'uireviewsheet'].every(f => normalized.includes(f));
    result.checks.push({ requirementId: '13.2', status: accepted ? 'Fixed' : 'Not fixed', step: 'Supporting Documents — valid bulk upload',
      finding: accepted ? 'Live upload through the actual file chooser accepted and displayed correctly packaged, nonempty DOCX, TXT and XLSX files together. The earlier failure used an empty TXT fixture and is superseded by this valid-file check.' : 'Live bulk upload through the actual file chooser did not accept/display all three valid nonempty DOCX/TXT/XLSX files.', ...bulk });
    if (accepted) {
      const before = bulk.tableRows.filter(row => row.toLowerCase().replace(/[^a-z0-9]/g, '').includes('uireviewword')).length;
      await upload([files[0]]);
      await p.waitForTimeout(1000);
      const duplicate = await capture('valid-duplicate-upload');
      const after = duplicate.tableRows.filter(row => row.toLowerCase().replace(/[^a-z0-9]/g, '').includes('uireviewword')).length;
      const duplicateAccepted = after > before;
      result.checks.push({ requirementId: '13.3', status: !before ? 'Cannot verify' : duplicateAccepted ? 'Not fixed' : 'Fixed', step: 'Supporting Documents — duplicate valid file',
        finding: duplicateAccepted ? 'After a successful initial upload, uploading the identical DOCX again added a second document row.' : 'After a successful initial upload, uploading the identical DOCX again did not add a second document row.', before, after, ...duplicate });
    } else result.checks.push({ requirementId: '13.3', status: 'Cannot verify', step: 'Supporting Documents — duplicate valid file', finding: 'The valid initial upload failed, so duplicate prevention is still blocked.', ...bulk });
  } catch (error) {
    result.observations.push({ error: error.message, ...await capture('upload-check-last-state') });
    result.checks.push({ requirementId: '13.2', status: 'Cannot verify', step: 'Supporting Documents — valid upload test', finding: 'The valid-file upload check could not complete: ' + error.message });
    process.exitCode = 1;
  } finally {
    await writeFile(resolve('data/ui/upload-live-check.json'), JSON.stringify(result, null, 2) + '\n');
    await b.close();
    console.log('Saved valid-file upload checks.');
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
