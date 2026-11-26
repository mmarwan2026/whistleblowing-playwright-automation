# Public UI text inventory

Run `npm run ui:record` from the project root. The recorder uses `TEST_ENV` to
select environment-specific URLs (for example, `QA_BASE_URL`), with `BASE_URL`
as a fallback, just like [the Playwright configuration](../../playwright.config.ts).
It writes [public-ui-text.json](./public-ui-text.json) with the selected environment
and source origin so captures can be attributed to QA or DEV.
It visits the landing page, reporting notice, seven submission steps, previous
reporting branches, and follow-up access page. It stops before submitting a report.

### QA verification on 2026-11-16

The live Supporting Documents and Declaration and Consent labels match their
page objects. A supported PDF with a description allows navigation to the current
single declaration acknowledgement. The focused `TC-057` smoke test exercises
this route without submitting a report.

The no-document route remains blocked by the QA application: checking
"I don't have any documents to upload" immediately returns to unchecked. The
deployed boolean-answer handler interprets the semantic answer `no` as an
unchecked value, even though checking this particular checkbox means no documents.
Keep the checked-state assertion in [SupportingDocumentsStep](../../pages/public/submit-report/steps/SupportingDocumentsStep.ts)
so the minimum anonymous submission test continues to detect this defect.

The JSON groups observed text by area, step and frame, including page titles,
headings, sections, step labels, labels, placeholders, buttons, links, title
attributes, visible paragraph text, select options and field metadata. Credentials
are redacted. Visible report-view text is included when inspecting a QA report.
The `coverage` and `errors` properties describe what the run actually reached;
they do not guarantee every conditional state has been visited.

Set `UI_REFERENCE_NUMBER` and `UI_ACCESS_CODE` in your local environment to record
an existing QA report's follow-up page, report view, mailbox and attachment history.
Do not commit these credentials.

For additional conditional fields and dialogs, run `npm run ui:record -- --interactive`.
After the automatic pass, browse to each desired state and enter its section/step
name in the terminal to capture it. Enter `done` to save and close the browser.
Each run replaces the JSON file.

## Live comment review

The updated [HTML report](./public-ui-text.html) includes the full comparison,
remaining blockers, searchable findings and embedded screenshot evidence. It opens
offline without its companion files.

The live review expanded the original metadata-only capture to include paragraphs,
conditional sections, the handling-information overlay, upload guidance, submission
confirmation, the secure mailbox and attachment history.

`npm run ui:record -- --live-review` enables the synthetic anonymous QA flow. It
can create a report and reuses credentials saved locally in the Git-ignored
`storage/ui-review-session.json`; they are not exported. To refresh only secured
follow-up while preserving the other captured states, add `--follow-up-only`.

Supporting checks and exports:

```text
python scripts/create-ui-review-files.py
node scripts/check-public-ui-behavior.cjs
node scripts/check-ui-upload.cjs
node scripts/check-staff-reference.cjs
node scripts/check-country-codes.cjs
python data/ui/build-comments-comparison.py
python scripts/export-ui-html.py
```

Generate the valid upload fixtures before using the live recorder's upload mode.
The behavior checks exercise country search, mobile sizing, dark-mode contrast,
tooltips and completed-step navigation. The upload check uses valid nonempty
DOCX/TXT/XLSX fixtures and the actual browser file chooser. It verifies duplicate
prevention only after a successful initial upload. The mailbox check types and
clears text without sending a message. Staff search is read-only.

The earlier empty-TXT upload failure was superseded by the successful valid-file
retest. Current results and provenance are recorded in the comparison JSON and
the live-check JSON files in this directory.

## Automation data aligned with the live UI

Public page objects, fixtures, flows and their test assertions use the current
labels and controls, including the category listbox, Individuals Involved,
entity relationships, Supporting Documents, Declaration and Consent, and
follow-up access. The current declaration data is
`declarationAndConsent: { acknowledged: true }`. E2E naming changes are documented
in [the fixture guide](../e2e/README.md).
Previous Reporting uses `fullName`, `jobTitle`, `companyName` and
`departmentName`; obsolete separate last-name, relevant-information and
exact-date/description fields have been removed. Platform reference/date fields
are filled only in that branch. Another-channel reporting has no date control.
The current another-channel branch also requires `phoneNumber` and `emailAddress`
for the previous recipient and supports an optional `countryCode`. Individuals
Involved now uses a searchable button/listbox country picker rather than a native
select. Saudi Arabia (`+966`) was verified in both pickers on 2026-11-16.

Synthetic identified reporter fixtures use the verified available `+20` country
code. The picker currently returns no match for `Egypt` or `+966`; this remains
a defect in [country-code-check.json](./country-code-check.json) and the report.
Required Change text from the Word document is preserved separately from live
automation labels. Updating a test locator does not mark the application fixed.

Run the focused checks without submitting reports:

```text
npx playwright test tests/unit/public tests/smoke/public/full-intake-flow.spec.ts tests/smoke/public/live-data-alignment.spec.ts --project=chromium --workers=2
```

The follow-up alignment test reuses the ignored local QA session file and skips
when it is absent. It opens the saved report and mailbox without sending messages.
