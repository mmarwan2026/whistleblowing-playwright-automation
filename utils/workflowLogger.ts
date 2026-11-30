import { test } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const announcedCases = new WeakSet<object>();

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

export function formatWorkflowLine(status: 'RUNNING' | 'PASS' | 'FAIL', role: string, action: string): string {
  return `[${status}]${status === 'RUNNING' ? ' ' : '  '}${role.padEnd(11)} | ${action}`;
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
  verification?: { role: 'Verify' | 'System'; action: string; revealLocalAccessCode?: boolean; compact?: boolean },
): void {
  if (!/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/.test(reference)) {
    throw new Error('Generated report reference is invalid.');
  }
  if (!/^\d{6}$/.test(accessCode)) {
    throw new Error('Generated access code is invalid.');
  }
  console.log(verification?.compact
    ? `[PASS] ${verification.action}`
    : formatWorkflowLine('PASS', verification?.role ?? 'Verify', verification?.action ?? 'Verify Report Submission'));
  console.log(`[REF]         ${reference}`);
  console.log(`[ACCESS CODE] ${accessCode}`);
  if (verification?.revealLocalAccessCode && !process.env.CI &&
      !/^(prod|production)$/i.test(process.env.TEST_ENV || '') && process.env.NODE_ENV !== 'production') {
    // Worker stdout is retained in Playwright reports. Send only a one-time file ID to the reporter.
    const fileName = `whistle-e2e-access-${randomBytes(16).toString('hex')}.txt`;
    writeFileSync(join(tmpdir(), fileName), accessCode, { flag: 'wx', mode: 0o600 });
    console.log(`[LOCAL ACCESS CODE] ${fileName}`);
  }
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
  const line = (status: 'RUNNING' | 'PASS' | 'FAIL') => stage.compact
    ? `[${status}] ${stage.action}`
    : formatWorkflowLine(status, stage.role === 'Lead Investigator' ? 'Lead' : stage.role, stage.action);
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
