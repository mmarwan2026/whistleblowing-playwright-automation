import { test } from '@playwright/test';

const announcedCases = new WeakSet<object>();

export type WorkflowStatus =
  | 'HEADER'
  | 'TEST'
  | 'SETUP'
  | 'RUNNING'
  | 'PASS'
  | 'FAIL'
  | 'WARN'
  | 'REF'
  | 'ACCESS CODE'
  | 'SKIP';

const ansi = {
  reset: '\x1b[0m',
  brightCyan: '\x1b[96m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  orange: '\x1b[38;5;208m',
  magenta: '\x1b[35m',
  gray: '\x1b[90m',
} as const;

const statusColors: Record<WorkflowStatus, string> = {
  HEADER: ansi.brightCyan,
  TEST: ansi.brightCyan,
  SETUP: ansi.blue,
  RUNNING: ansi.yellow,
  PASS: ansi.green,
  FAIL: ansi.red,
  WARN: ansi.orange,
  REF: ansi.magenta,
  'ACCESS CODE': ansi.magenta,
  SKIP: ansi.gray,
};

const statusPattern = /^\[(HEADER|TEST|SETUP|RUNNING|PASS|FAIL|WARN|REF|ACCESS CODE|SKIP)\]/;
const statusLabelWidth = 10;
const roleColumnWidth = 18;

function supportsAnsiColors(): boolean {
  return !process.env.NO_COLOR && (!!process.stdout.isTTY || !!process.env.FORCE_COLOR);
}

export function colorizeWorkflowLine(line: string): string {
  if (!supportsAnsiColors()) return line;
  if (/^(?:E2E\b|Browser:|\[\d{2}\/\d{2}\])/.test(line)) {
    return `${ansi.brightCyan}${line}${ansi.reset}`;
  }
  if (/^(?:={10,}|-{10,})$/.test(line)) return `${ansi.gray}${line}${ansi.reset}`;
  const status = statusPattern.exec(line)?.[1] as WorkflowStatus | undefined;
  if (!status) return line;
  const label = `[${status}]`;
  return `${statusColors[status]}${label}${ansi.reset}${line.slice(label.length)}`;
}

export function formatWorkflowOutputLine(line: string): string {
  const result = /^\[RESULT\]\s+(PASSED|FAILED|SKIPPED)(.*)$/i.exec(line);
  if (result) {
    const status = result[1].toUpperCase() === 'PASSED' ? 'PASS'
      : result[1].toUpperCase() === 'FAILED' ? 'FAIL' : 'SKIP';
    return colorizeWorkflowLine(formatWorkflowLine(status, 'Result', `${result[1].toUpperCase()}${result[2]}`));
  }
  const section = /^\[(SETUP|TEST|WARN|SKIP)\]\s+(.+)$/.exec(line);
  const normalized = section && !section[2].includes('|')
    ? formatWorkflowLine(section[1] as 'SETUP' | 'TEST' | 'WARN' | 'SKIP', section[1] === 'SETUP' ? 'Setup' : 'Test', section[2])
    : line;
  return colorizeWorkflowLine(normalized);
}

export function safeFailureReason(error: unknown): string {
  const message = error && typeof error === 'object' && 'message' in error
    ? String(error.message) : '';
  if (/ERR_NETWORK_ACCESS_DENIED/i.test(message)) return 'Network access denied';
  if (/file data stream has unexpected number of bytes|\.playwright-artifacts.*ENOENT/i.test(message))
    return 'Trace artifact write failed';
  if (/timeout|timed out/i.test(message)) return message.split('\n')[0].trim() || 'Timed out waiting for the UI';
  if (/expect\(|assert|expected/i.test(message)) return message.split('\n')[0].trim() || 'Assertion failed';
  if (/closed|crashed/i.test(message)) return 'Browser or page closed';
  return message.split('\n')[0].trim() || 'Workflow or setup error';
}

export function formatWorkflowLine(status: Exclude<WorkflowStatus, 'HEADER' | 'REF' | 'ACCESS CODE'>, role: string, action: string): string {
  return `[${status}]`.padEnd(statusLabelWidth) + `${role.padEnd(roleColumnWidth)} | ${action}`;
}

type WorkflowStage = {
  caseId: string | (() => string | undefined);
  role: 'Reporter' | 'HoD' | 'Lead Investigator' | 'Group Chief' | 'Verify' | 'System';
  action: string;
  compact?: boolean;
};

// Call only after the submission helper has verified the response and success page.
// Recheck before printing so no unvalidated credential gets a success log.
export function logVerifiedReportCredentials(
  reference: string,
  accessCode: string,
  verification?: { role: 'Verify' | 'System'; action: string; compact?: boolean },
): void {
  if (!/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/.test(reference)) {
    throw new Error('Generated report reference is invalid.');
  }
  if (!/^\d{6}$/.test(accessCode)) {
    throw new Error('Generated access code is invalid.');
  }
  console.log(formatWorkflowLine('PASS', verification?.role ?? 'Verify', verification?.action ?? 'Verify Report Submission'));
  console.log(`[REF]         ${reference}`);
  console.log(`[ACCESS CODE] ${accessCode}`);
}

export async function logWorkflowStage<T>(stage: WorkflowStage, action: () => Promise<T>): Promise<T> {
  // The outer setup wrapper is retained for Playwright reporting, while the
  // actual submission and assignment stages provide the terminal progress.
  if (stage.action === 'Create and assign fresh AAPA case') {
    return action();
  }
  const startingErrors = test.info().errors.length;
  const caseId = () => typeof stage.caseId === 'function' ? stage.caseId() || 'pending' : stage.caseId;
  const announceCase = () => {
    const id = caseId();
    if (id === 'pending') return;
    const info = test.info();
    if (announcedCases.has(info)) return;
    announcedCases.add(info);
    console.log(`[CASE] ${id}`);
  };
  const line = (status: 'RUNNING' | 'PASS' | 'FAIL') =>
    formatWorkflowLine(status, stage.role === 'Lead Investigator' ? 'Lead' : stage.role, stage.action);
  announceCase();
  console.log(line('RUNNING'));
  try {
    const result = await action();
    announceCase();
    if (test.info().errors.length > startingErrors) {
      console.error(`${line('FAIL')}: Assertion failed`);
    } else {
      console.log(line('PASS'));
    }
    return result;
  } catch (error) {
    // Playwright reports the full error. Keep terminal stage logs free of case data and credentials.
    announceCase();
    console.error(`${line('FAIL')}: ${safeFailureReason(error)}`);
    throw error;
  }
}

export function loggedWorkflowStep<T>(
  title: string,
  stage: WorkflowStage,
  action: () => Promise<T>,
): Promise<T> {
  return logWorkflowStage(stage, () => test.step(title, action));
}
