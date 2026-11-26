import { expect, Page, test } from '@playwright/test';
import { ReportingNoticePage } from '../../../pages/public/ReportingNoticePage';
import { SubmitReportPage } from '../../../pages/public/submit-report/SubmitReportPage';

test.describe.configure({ mode: 'serial' });

async function assertReporterInfoStaticText(
  page: Page,
  identifiedFields = false
) {
  await expect(page.getByRole('heading', {
    name: 'Reporter Information',
    level: 2
  })).toBeVisible();

  await expect(page.getByRole('checkbox', {
    name: "I do not wish to disclose my identity and would like to remain anonymous."
  })).toBeVisible();

  await expect(page.getByText('How would you like us to contact you? You may select one or both contact methods.', {
    exact: false
  }).last()).toBeVisible();

  if (identifiedFields) {
    for (const text of ['First Name', 'Last Name', 'Company', 'Department', 'Position']) {
      await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
    }

    await expect(page.locator('#company')).toHaveAttribute('title', 'Enter the full company name. Do not use acronyms.');
    await expect(page.locator('#department')).toHaveAttribute('title', 'Enter the full department name. Do not use acronyms.');
    await expect(page.locator('#position')).toHaveAttribute('title', 'Enter your full job title. Do not use acronyms.');
  }
}


// ============================================================
// REPORTER INFO
// ============================================================


// ============================================================
// TC-001
// Anonymous Reporter Happy Path
// ============================================================

test(
  'TC-001 | Anonymous reporter can continue to Report Details @smoke @public @intake',
  async ({ page }) => {

    const submit =
      new SubmitReportPage(page);

    const notice =
      new ReportingNoticePage(page);

    // --------------------------------------------------------
    // Open public portal
    // --------------------------------------------------------

    await submit.open();

    // --------------------------------------------------------
    // Reporting & Confidentiality Notice
    // --------------------------------------------------------

    await notice.verifyLoaded();
    await notice.next();

    // --------------------------------------------------------
    // Reporter Info
    // --------------------------------------------------------

    await submit.reporterInfo.verifyLoaded();
    await assertReporterInfoStaticText(page);

    await submit.reporterInfo.fill({
      identityType: 'anonymous',
      relationshipToRsg: 'Employee'
    });

    await submit.reporterInfo.next();

    // --------------------------------------------------------
    // Report Details
    // --------------------------------------------------------

    await expect(
      page.getByRole('heading', {
        name: 'Report Details',
        level: 2
      })
    ).toBeVisible();
  }
);


// ============================================================
// TC-002
// Identified Reporter Happy Path
// ============================================================

test(
  'TC-002 | Identified reporter can continue to Report Details @smoke @public @intake',
  async ({ page }) => {

    const submit =
      new SubmitReportPage(page);

    const notice =
      new ReportingNoticePage(page);

    await submit.open();

    await notice.verifyLoaded();
    await notice.next();

    await submit.reporterInfo.verifyLoaded();
    await assertReporterInfoStaticText(page);

    await submit.reporterInfo.fill({
      identityType: 'identified',

      firstName: 'Synthetic',
      lastName: 'Reporter',

      company: 'Synthetic Test Company',

      department:
        'Quality Assurance',

      position:
        'QA Engineer',

      phoneNumber:
        '+201000000000',

      countryCode:
        '+20',

      emailAddress:
        'qa.automation@example.com'
    });

    await assertReporterInfoStaticText(page, true);

    await submit.reporterInfo.next();

    await expect(
      page.getByRole('heading', {
        name: 'Report Details',
        level: 2
      })
    ).toBeVisible();
  }
);


// ============================================================
// TC-003
// Reporter Category Mandatory
// ============================================================

test(
  'TC-003 | Reporter Category is mandatory @regression @validation @public @intake',
  async ({ page }) => {

    const submit =
      new SubmitReportPage(page);

    const notice =
      new ReportingNoticePage(page);

    // --------------------------------------------------------
    // Open public portal
    // --------------------------------------------------------

    await submit.open();

    await notice.verifyLoaded();
    await notice.next();

    // --------------------------------------------------------
    // Reporter Info
    // --------------------------------------------------------

    await submit.reporterInfo.verifyLoaded();
    await assertReporterInfoStaticText(page);

    // Select Anonymous
    await submit.reporterInfo.selectAnonymous();

    // Reporter Category intentionally empty
    await submit.reporterInfo.next();

    // --------------------------------------------------------
    // Reporter Category validation
    // --------------------------------------------------------

    const reporterCategory =
      page.getByRole('combobox', {
        name: /^Your Relationship to RSG/
      });

    await expect(
      reporterCategory
    ).toBeVisible();

    await expect(reporterCategory).toHaveValue('');

    // --------------------------------------------------------
    // Must remain on Reporter Info
    // --------------------------------------------------------

    await expect(
      page.getByRole('heading', {
        name: 'Reporter Information',
        level: 2
      })
    ).toBeVisible();
  }
);


// ============================================================
// TC-004
// Identity Selection Mandatory
// ============================================================

test(
  'TC-004 | Identity selection is mandatory @regression @validation @public @intake',
  async ({ page }) => {

    const submit =
      new SubmitReportPage(page);

    const notice =
      new ReportingNoticePage(page);

    await submit.open();

    await notice.verifyLoaded();
    await notice.next();

    await submit.reporterInfo.verifyLoaded();
    await assertReporterInfoStaticText(page);

    // --------------------------------------------------------
    // Identity intentionally NOT selected
    // Reporter Category intentionally NOT selected
    // --------------------------------------------------------

    await submit.reporterInfo.next();

    await expect(page.getByRole('checkbox', {
      name: "I do not wish to disclose my identity and would like to remain anonymous."
    })).not.toBeChecked();

    // --------------------------------------------------------
    // Remain on Reporter Info
    // --------------------------------------------------------

    await expect(
      page.getByRole('heading', {
        name: 'Reporter Information',
        level: 2
      })
    ).toBeVisible();
  }
);


// ============================================================
// TC-005
// Back Button
// ============================================================

test(
  'TC-005 | Reporter Information first step has no Previous control @regression @navigation @public @intake',
  async ({ page }) => {

    const submit =
      new SubmitReportPage(page);

    const notice =
      new ReportingNoticePage(page);

    await submit.open();

    await notice.verifyLoaded();
    await notice.next();

    await submit.reporterInfo.verifyLoaded();
    await assertReporterInfoStaticText(page);

    // --------------------------------------------------------
    // Back button
    // --------------------------------------------------------

    const backButton =
      page.getByRole('button', {
        name: /^(Back|Previous)$/
      });

    await expect(
      backButton
    ).toHaveCount(0);

    // --------------------------------------------------------
    // Still Reporter Info
    // --------------------------------------------------------

    await expect(
      page.getByRole('heading', {
        name: 'Reporter Information',
        level: 2
      })
    ).toBeVisible();
  }
);


// ============================================================
// TC-006
// Quick Exit
// ============================================================

test(
  'TC-006 | Quick Exit is available on Reporter Info @regression @security @public @intake',
  async ({ page }) => {

    const submit =
      new SubmitReportPage(page);

    const notice =
      new ReportingNoticePage(page);

    await submit.open();

    await notice.verifyLoaded();
    await notice.next();

    await submit.reporterInfo.verifyLoaded();
    await assertReporterInfoStaticText(page);

    // --------------------------------------------------------
    // Quick Exit
    // --------------------------------------------------------

    const quickExit =
      page.getByRole('button', {
        name: 'Click to leave this page instantly. Use if you need to hide your activity quickly.'
      });

    await expect(
      quickExit
    ).toBeVisible();

    await expect(
      quickExit
    ).toBeEnabled();

    // --------------------------------------------------------
    // Still Reporter Info
    // --------------------------------------------------------

    await expect(
      page.getByRole('heading', {
        name: 'Reporter Information',
        level: 2
      })
    ).toBeVisible();
  }
);


// ============================================================
// TC-007
// Identified Reporter Mandatory Fields
// ============================================================

test(
  'TC-007 | Identified reporter requires mandatory fields @regression @validation @public @intake',
  async ({ page }) => {

    const submit =
      new SubmitReportPage(page);

    const notice =
      new ReportingNoticePage(page);

    await submit.open();

    await notice.verifyLoaded();
    await notice.next();

    await submit.reporterInfo.verifyLoaded();
    await assertReporterInfoStaticText(page);

    // --------------------------------------------------------
    // Select Identified
    // --------------------------------------------------------

    await submit.reporterInfo.selectIdentified();
    await assertReporterInfoStaticText(page, true);

    // --------------------------------------------------------
    // Leave identified reporter fields empty
    // --------------------------------------------------------

    await submit.reporterInfo.next();

    // --------------------------------------------------------
    // Must remain on Reporter Info
    // --------------------------------------------------------

    await expect(
      page.getByRole('heading', {
        name: 'Reporter Information',
        level: 2
      })
    ).toBeVisible();

    // --------------------------------------------------------
    // Find invalid fields
    // --------------------------------------------------------

    await expect.poll(() => page.locator('[aria-invalid="true"]').count())
      .toBeGreaterThan(0);
  }
);


