import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative } from 'node:path';
import { formatWorkflowLine, safeFailureReason } from '../utils/workflowLogger';

const isE2E = (test: TestCase) => /[/\\]e2e[/\\]/.test(test.location.file);
const cleanTitle = (title: string) => title.replace(/\s+@\w+/g, '').trim();
const workflowLine = /^(?:\[\d{2}\/\d{2}\]|\[(?:SETUP|FOLLOW-UP|VERIFICATION|TEST|RUNNING|PASS|FAIL|CASE|REF|ACCESS CODE|LOCAL ACCESS CODE|COVERAGE|ERROR|PHASE|EVIDENCE|RESULT)\])/;
const divider = '='.repeat(52);
const separator = '-'.repeat(52);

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
      console.log(`${divider}\nE2E 05 | REPORTER FOLLOW-UP VIEW REPORT\nBrowser: Chromium | Total Scenarios: ${followUpTests.length}\n${divider}`);
    }
  }

  onTestBegin(test: TestCase): void {
    if (!isE2E(test)) {
      console.log(`[TEST] START | ${cleanTitle(test.title)} | ${browserName(test)}`);
      return;
    }
    if (/05-reporter-follow-up-view-report\.e2e\.spec\.ts$/i.test(test.location.file)) return;
    const key = groupKey(test);
    const group = this.tests.filter(candidate => groupKey(candidate) === key);
    if (!this.printedGroups.has(key)) {
      this.printedGroups.add(key);
      console.log(`${divider}\n${featureLabel(test)}\nBrowser: ${browserName(test)} | Scenarios: ${group.length}\n${divider}`);
    }
    console.log(`\n[${group.indexOf(test) + 1}/${group.length}] ${scenarioLabel(test.title).toUpperCase()}\n${separator}`);
  }

  private clearActiveLine(): void {
    if (this.activeLine && this.updateTerminalLine) process.stdout.write('\r\x1b[2K');
  }

  private showLine(line: string): void {
    if (this.activeLine && this.updateTerminalLine) {
      this.clearActiveLine();
      process.stdout.write(`${line}\n${this.activeLine.text}`);
    } else {
      process.stdout.write(`${line}\n`);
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
          process.stdout.write(line);
        }
      } else if (line.startsWith('[PASS]') || line.startsWith('[FAIL]')) {
        if (this.activeLine?.testId === test?.id) {
          this.clearActiveLine();
          this.activeLine = undefined;
        }
        process.stdout.write(`${line}\n`);
      } else if (line.startsWith('[ACCESS CODE]')) {
        const accessCode = line.slice('[ACCESS CODE]'.length).trim();
        this.showAccessCode(accessCode);
      } else if (line.startsWith('[LOCAL ACCESS CODE]')) {
        const fileName = line.slice('[LOCAL ACCESS CODE]'.length).trim();
        if (!/^whistle-e2e-access-[a-f0-9]{32}\.txt$/.test(fileName)) continue;
        const filePath = join(tmpdir(), fileName);
        try {
          const localTerminal = !!process.stdout.isTTY && !process.env.CI &&
            !/^(prod|production)$/i.test(process.env.TEST_ENV || '') && process.env.NODE_ENV !== 'production';
          const code = localTerminal ? readFileSync(filePath, 'utf8') : '';
          if (localTerminal && /^\d{6}$/.test(code)) this.showAccessCode(code);
        } catch {
          // The full code is shown only when the local one-time handoff succeeds.
        } finally {
          try { unlinkSync(filePath); } catch { /* Already removed or unavailable. */ }
        }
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
      process.stdout.write(`[FAIL]  ${action}: ${safeFailureReason(result.error)}\n`);
    }
    if (!isE2E(test)) {
      if (result.status === 'passed') console.log(`[TEST] PASS | ${cleanTitle(test.title)}`);
      else if (result.status !== 'skipped') console.error(formatWorkflowLine('FAIL', 'Test', safeFailureReason(result.error)));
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
      console.log(`[RESULT] SKIPPED${suffix}`);
      return;
    }
    if (result.status === 'passed') {
      console.log(`[RESULT] PASSED${suffix}`);
      return;
    }
    const evidence = result.attachments.find(attachment => attachment.path && /trace|screenshot|video/i.test(attachment.name));
    const location = evidence?.path ? ` | Evidence: ${relative(process.cwd(), evidence.path).replace(/\\/g, '/')}` : '';
    console.error(`[RESULT] FAILED${suffix} | ${safeFailureReason(result.error)}${location}`);
  }

  onError(error: TestError): void {
    console.error(formatWorkflowLine('FAIL', 'Run', safeFailureReason(error)));
  }

  onEnd(_result: FullResult): void {
    if (this.listOnly) return;
    const followUpTests = this.tests.filter(test => /05-reporter-follow-up-view-report\.e2e\.spec\.ts$/i.test(test.location.file));
    if (!followUpTests.length) return;
    const green = (value: string) => process.stdout.isTTY ? `\x1b[32m${value}\x1b[0m` : value;
    const red = (value: string) => process.stdout.isTTY ? `\x1b[31m${value}\x1b[0m` : value;
    const label = (test: TestCase) => {
      const id = /^(E2E-[A-Z0-9-]+)/.exec(test.title)?.[1] || test.title;
      const branch = /another reporting channel/i.test(test.title) ? 'Another Channel'
        : /first-time reporting/i.test(test.title) ? 'First-Time' : 'Platform';
      const details = /minimum details/i.test(test.title) ? 'Minimum Details'
        : /full details/i.test(test.title) ? 'Full Details' : 'Mixed Details';
      return `${id.padEnd(10)} ${branch.padEnd(16)} ${details}`;
    };
    const passed = followUpTests.filter(test => ['expected', 'flaky'].includes(test.outcome())).length;
    const failed = followUpTests.filter(test => test.outcome() === 'unexpected').length;
    const skipped = followUpTests.filter(test => test.outcome() === 'skipped').length;
    console.log(`\n${divider}\nE2E 05 | EXECUTION SUMMARY\n${divider}`);
    for (const group of ['ANONYMOUS', 'IDENTIFIED']) {
      console.log(`\n${group}\n${separator}`);
      for (const test of followUpTests.filter(test => new RegExp(group, 'i').test(test.title))) {
        const status = ['expected', 'flaky'].includes(test.outcome()) ? green('[PASS]')
          : test.outcome() === 'skipped' ? '[SKIP]' : red('[FAIL]');
        console.log(`${status} ${label(test)}`);
      }
    }
    const total = followUpTests.length;
    const rate = total ? (passed / total * 100).toFixed(2) : '0.00';
    console.log(`\n${separator}\nTotal     : ${total}\nPassed    : ${passed}\nFailed    : ${failed}\nSkipped   : ${skipped}\nPass Rate : ${rate}%\n${separator}\nOVERALL RESULT: ${failed || skipped ? red('FAILED') : green('PASSED')}\n${divider}`);
  }
}
