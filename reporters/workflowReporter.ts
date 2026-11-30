import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { basename, relative } from 'node:path';
import { formatWorkflowLine, formatWorkflowOutputLine, safeFailureReason } from '../utils/workflowLogger';

const isE2E = (test: TestCase) => /[/\\]e2e[/\\]/.test(test.location.file);
const cleanTitle = (title: string) => title.replace(/\s+@\w+/g, '').trim();
const workflowLine = /^(?:\[\d{2}\/\d{2}\]|\[(?:SETUP|FOLLOW-UP|VERIFICATION|TEST|RUNNING|PASS|FAIL|WARN|SKIP|CASE|REF|ACCESS CODE|COVERAGE|ERROR|PHASE|EVIDENCE|RESULT)\])/;
const divider = '='.repeat(52);
const separator = '-'.repeat(52);

function printWorkflowLines(...lines: string[]): void {
  console.log(lines.map(formatWorkflowOutputLine).join('\n'));
}

function browserName(test: TestCase): string {
  const name = test.parent.project()?.use.browserName || test.parent.project()?.name || 'unknown';
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function featureLabel(test: TestCase): string {
  const file = basename(test.location.file).replace(/(?:\.e2e)?\.spec\.ts$/, '');
  const [, number, name] = /^(?:(\d+)-)?(.+)$/.exec(file) || [];
  return `E2E${number ? ` ${number}` : ''} | ${(name || file).replace(/-/g, ' ').replace(/\bfollow up\b/gi, 'follow-up').toUpperCase()}`;
}

function scenarioLabel(title: string): string {
  if (/anonymous.*follow.up.*message/i.test(title)) return 'Anonymous Follow-Up Message';
  if (/identified.*follow.up.*message/i.test(title)) return 'Identified Follow-Up Message';
  if (/(anonymous|identified).*follow.up opens View Report/i.test(title)) {
    const type = /anonymous/i.test(title) ? 'Anonymous' : 'Identified';
    const branch = /another reporting channel/i.test(title) ? 'Another Reporting Channel'
      : /first-time reporting/i.test(title) ? 'First-Time Reporting' : 'Platform Reporting';
    return `${type} | ${branch} | ${/not aware\/no/i.test(title) ? 'Not Aware / No' : 'Details Provided'}`;
  }
  if (/group chief.*return/i.test(title)) return 'Group Chief Return for Revision';
  if (/group chief.*approv/i.test(title)) return 'Group Chief Approval';
  if (/\bHOD\b.*modif/i.test(title)) return 'HoD Modify and Return';
  if (/\bHOD\b.*return/i.test(title)) return 'HoD Return for Revision';
  if (/\bHOD\b.*approv|\bHOD\b.*submit/i.test(title)) return 'HoD Approval';
  const variant = /\b(?:with|for) (platform reporting|another reporting channel|first-time reporting)\b/i.exec(title);
  if (variant) return /not aware\/no/i.test(title) ? `${variant[1]} - Not Aware / No` : variant[1];
  if (/lead.*(?:prepare|preparation)/i.test(title)) return 'Complete AAPA Assessment';
  if (/assign.*lead|lead.*assignment/i.test(title)) return 'Lead Assignment';
  if (/follow.up.*message/i.test(title)) return 'Follow-up Message';
  if (/follow.up/i.test(title)) return 'View Follow-up Report';
  if (/submit|submission/i.test(title)) return 'Report Submission';
  return 'Main Flow';
}

function groupKey(test: TestCase): string {
  return `${test.location.file}|${browserName(test)}`;
}

export default class WorkflowReporter implements Reporter {
  private tests: TestCase[] = [];
  private listOnly = false;
  private printedGroups = new Set<string>();
  private caseByTest = new Map<string, string>();
  private displayedAccessCodes = new Set<string>();
  private outputRemainder = new Map<string, string>();
  private updateTerminalLine = false;
  private activeLine?: { testId: string; text: string };

  printsToStdio(): boolean { return true; }

  onBegin(config: FullConfig, suite: Suite): void {
    this.tests = suite.allTests();
    this.listOnly = config.argv.includes('--list');
    this.updateTerminalLine = !!process.stdout.isTTY && !process.env.CI && config.workers === 1;
    if (this.listOnly) {
      console.log('Listing tests:');
      for (const test of this.tests) {
        console.log(`  [${test.parent.project()?.name || 'unknown'}] ${relative(process.cwd(), test.location.file).replace(/\\/g, '/')}:${test.location.line} > ${test.title}`);
      }
      console.log(`Total: ${this.tests.length} tests`);
    }
    const followUpTests = this.tests.filter(test => /05-reporter-follow-up-view-report\.e2e\.spec\.ts$/i.test(test.location.file));
    if (followUpTests.length) {
      printWorkflowLines(divider, 'E2E 05 | REPORTER FOLLOW-UP VIEW REPORT',
        `Browser: Chromium | Total Scenarios: ${followUpTests.length}`, divider);
    }
  }

  onTestBegin(test: TestCase): void {
    if (!isE2E(test)) {
      console.log(formatWorkflowOutputLine(formatWorkflowLine('TEST', 'Test', `START | ${cleanTitle(test.title)} | ${browserName(test)}`)));
      return;
    }
    if (/05-reporter-follow-up-view-report\.e2e\.spec\.ts$/i.test(test.location.file)) return;
    const key = groupKey(test);
    const group = this.tests.filter(candidate => groupKey(candidate) === key);
    if (!this.printedGroups.has(key)) {
      this.printedGroups.add(key);
      printWorkflowLines(divider, featureLabel(test),
        `Browser: ${browserName(test)} | Scenarios: ${group.length}`, divider);
    }
    printWorkflowLines('', `[${String(group.indexOf(test) + 1).padStart(2, '0')}/${String(group.length).padStart(2, '0')}] ${scenarioLabel(test.title).toUpperCase()}`, separator);
  }

  private clearActiveLine(): void {
    if (this.activeLine && this.updateTerminalLine) process.stdout.write('\r\x1b[2K');
  }

  private showLine(line: string): void {
    const formatted = formatWorkflowOutputLine(line);
    if (this.activeLine && this.updateTerminalLine) {
      this.clearActiveLine();
      process.stdout.write(`${formatted}\n${formatWorkflowOutputLine(this.activeLine.text)}`);
    } else {
      process.stdout.write(`${formatted}\n`);
    }
  }

  private showAccessCode(accessCode: string): void {
    if (this.displayedAccessCodes.has(accessCode)) return;
    this.displayedAccessCodes.add(accessCode);
    this.showLine(`[ACCESS CODE] ${accessCode}`);
  }

  private forward(chunk: string | Buffer, test: TestCase | undefined, stream: NodeJS.WriteStream): void {
    if (test && !isE2E(test)) {
      stream.write(chunk);
      return;
    }
    const key = `${test?.id || 'run'}:${stream === process.stdout ? 'out' : 'err'}`;
    const combined = (this.outputRemainder.get(key) || '') + chunk.toString();
    const lines = combined.split(/\r?\n/);
    this.outputRemainder.set(key, lines.pop() || '');
    for (const line of lines) {
      if (!workflowLine.test(line)) continue;
      if (line.startsWith('[CASE]') && test) {
        const caseId = line.slice('[CASE]'.length).trim();
        if (caseId && !this.caseByTest.has(test.id)) {
          this.caseByTest.set(test.id, caseId);
          this.showLine(line);
        }
      } else if (line.startsWith('[RUNNING]')) {
        if (this.updateTerminalLine && test) {
          this.clearActiveLine();
          this.activeLine = { testId: test.id, text: line };
          process.stdout.write(formatWorkflowOutputLine(line));
        }
      } else if (line.startsWith('[PASS]') || line.startsWith('[FAIL]')) {
        if (this.activeLine?.testId === test?.id) {
          this.clearActiveLine();
          this.activeLine = undefined;
        }
        process.stdout.write(`${formatWorkflowOutputLine(line)}\n`);
      } else if (line.startsWith('[ACCESS CODE]')) {
        const accessCode = line.slice('[ACCESS CODE]'.length).trim();
        this.showAccessCode(accessCode);
      } else if (line.startsWith('[REF]') || line.startsWith('[COVERAGE]') ||
                 line.startsWith('[SETUP]') || line.startsWith('[TEST]') ||
                 line.startsWith('[FOLLOW-UP]') || line.startsWith('[VERIFICATION]') ||
                 line.startsWith('[ERROR]') || line.startsWith('[PHASE]') ||
                 line.startsWith('[EVIDENCE]') || line.startsWith('[RESULT]')) {
        this.showLine(line);
      } else if (/^\[\d{2}\/\d{2}\]/.test(line)) {
        this.showLine(line);
      } else if (/^-{48,}$/.test(line)) {
        this.showLine(line);
      }
    }
  }

  onStdOut(chunk: string | Buffer, test?: TestCase): void { this.forward(chunk, test, process.stdout); }
  onStdErr(chunk: string | Buffer, test?: TestCase): void { this.forward(chunk, test, process.stderr); }

  onTestEnd(test: TestCase, result: TestResult): void {
    if (this.activeLine?.testId === test.id) {
      const action = this.activeLine.text.replace(/^\[RUNNING\]\s*/, '');
      this.clearActiveLine();
      this.activeLine = undefined;
      process.stdout.write(`${formatWorkflowOutputLine(formatWorkflowLine('FAIL', 'Test', `${action}: ${safeFailureReason(result.error)}`))}\n`);
    }
    if (!isE2E(test)) {
      if (result.status === 'passed') console.log(formatWorkflowOutputLine(formatWorkflowLine('PASS', 'Test', cleanTitle(test.title))));
      else if (result.status === 'skipped') console.log(formatWorkflowOutputLine(formatWorkflowLine('SKIP', 'Test', cleanTitle(test.title))));
      else console.error(formatWorkflowOutputLine(formatWorkflowLine('FAIL', 'Test', safeFailureReason(result.error))));
      return;
    }
    if (/05-reporter-follow-up-view-report\.e2e\.spec\.ts$/i.test(test.location.file)) {
      if (result.status !== 'passed' && result.status !== 'skipped') {
        const evidence = result.attachments.find(attachment => attachment.path && /trace|screenshot|video/i.test(attachment.name));
        console.error(`[ERROR] ${safeFailureReason(result.error)}`);
        if (evidence?.path) console.error(`[EVIDENCE] ${relative(process.cwd(), evidence.path).replace(/\\/g, '/')}`);
      }
      return;
    }
    const caseLabel = this.caseByTest.get(test.id);
    const suffix = caseLabel ? ` | Case: ${caseLabel}` : '';
    if (result.status === 'skipped') {
      console.log(formatWorkflowOutputLine(formatWorkflowLine('SKIP', 'Test', `Scenario${suffix} skipped`)));
      return;
    }
    if (result.status === 'passed') {
      console.log(formatWorkflowOutputLine(formatWorkflowLine('PASS', 'Test', `Scenario${suffix} passed`)));
      return;
    }
    const evidence = result.attachments.find(attachment => attachment.path && /trace|screenshot|video/i.test(attachment.name));
    const location = evidence?.path ? ` | Evidence: ${relative(process.cwd(), evidence.path).replace(/\\/g, '/')}` : '';
    console.error(`[RESULT] FAILED${suffix} | ${safeFailureReason(result.error)}${location}`);
  }

  onError(error: TestError): void {
    console.error(formatWorkflowOutputLine(formatWorkflowLine('FAIL', 'Run', safeFailureReason(error))));
  }

  onEnd(_result: FullResult): void {
    if (this.listOnly) return;
    const e2eTests = this.tests.filter(isE2E);
    if (!e2eTests.length) return;
    const passed = e2eTests.filter(test => ['expected', 'flaky'].includes(test.outcome())).length;
    const failed = e2eTests.filter(test => test.outcome() === 'unexpected').length;
    const skipped = e2eTests.filter(test => test.outcome() === 'skipped').length;
    const total = e2eTests.length;
    const overallPassed = failed === 0 && skipped === 0;
    printWorkflowLines(
      '',
      divider,
      'EXECUTION SUMMARY',
      divider,
      `Total Scenarios : ${total}`,
      `Passed          : ${passed}`,
      `Failed          : ${failed}`,
      `Skipped         : ${skipped}`,
      formatWorkflowLine(overallPassed ? 'PASS' : 'FAIL', 'Summary', overallPassed ? 'Final Result: PASSED' : 'Final Result: FAILED'),
      divider,
    );
  }
}
