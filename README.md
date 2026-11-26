# Whistleblowing Playwright Automation Framework

## HOD AAPA review

Run both HOD review scenarios independently. Each scenario creates a unique
report, assigns a lead investigator, prepares AAPA, and completes its own HOD
action through the application:

```powershell
npx playwright test 13-hod-aapa-review.e2e.spec.ts --headed
```

Run the existing full HOD workflow with explicit assignment and preparation
projects:

```powershell
npm run test:hod -- --headed
```

This uses [the HOD configuration](./playwright.hod.config.ts) to create a separate
case for approval and return, then runs tests 09, 10, and 13 for each branch.
Do not add a spec-file filter: it would exclude the prerequisite tests.
Case handoffs are stored under the Git-ignored `artifacts/aapa-workflow/<environment>/`
directory so clearing Playwright results does not remove them. The direct spec
command creates fresh cases without relying on those handoffs. The full workflow
continues to use its branch-specific handoffs.

Production-style Playwright + TypeScript framework for public whistleblowing intake,
follow-up, staff workflows, UI-based setup/cleanup, role-based authentication, security,
permissions, reporting and CI.

## Architecture

Tests → Business Flows → Page Objects → Reusable Components → Playwright

Supporting layers:

- Fixtures
- Models
- Factories
- Optional API service placeholders (not required by the UI-only test suite)
- Assertions
- Utilities
- Configuration
- Role-based storage state
- CI/CD

## Quick Start

```powershell
npm install
npx playwright install
Copy-Item .env.example .env
```

Update `.env` with your environment URLs and staff credentials.

Run:

```powershell
npm test
npm run test:smoke
npm run test:regression
npm run test:chromium
npm run test:debug
npm run test:ui
npm run report
```

## Important

Some public Reporter Info labels are based on confirmed UI text.

Other application-specific routes, locators and dropdown values are marked with
`TODO` where the real system details have not yet been confirmed. The test suite
does not require an application API; scenarios create their data through the UI.
Do not replace those TODOs by guessing.
