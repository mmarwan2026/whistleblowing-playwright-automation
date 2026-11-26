import { expect, test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { aapaHandoffFile, readAapaHandoff } from '../../../config/aapaWorkflow';

test('AAPA branch handoffs are distinct and outside Playwright results', () => {
  const paths = ['approval', 'return', 'groupChiefReturn'].map(branch =>
    aapaHandoffFile(branch as 'approval' | 'return' | 'groupChiefReturn'));
  expect(new Set(paths).size).toBe(3);
  for (const file of paths) {
    expect(file.startsWith(resolve('artifacts/aapa-workflow'))).toBe(true);
    expect(file.startsWith(resolve('test-results'))).toBe(false);
  }
});

test('missing handoff explains how to create the prerequisite cases', async ({}, testInfo) => {
  await expect(readAapaHandoff(testInfo.outputPath('missing.json')))
    .rejects.toThrow('Run npm run test:hod -- --headed');
});

for (const [description, content, message] of [
  ['invalid JSON', '{', 'invalid JSON'],
  ['invalid case identifiers', JSON.stringify({ caseId: 'wrong', referenceNumber: 'wrong' }), 'valid caseId and referenceNumber']
] as const) {
  test(`handoff rejects ${description}`, async ({}, testInfo) => {
    const file = testInfo.outputPath('assignment.json');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
    await expect(readAapaHandoff(file)).rejects.toThrow(message);
  });
}

test('valid handoff returns the exact case and reference', async ({}, testInfo) => {
  const file = testInfo.outputPath('assignment.json');
  const assignment = { caseId: '2026-123', referenceNumber: 'Ab12-Cd34-Ef56' };
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(assignment));
  expect(await readAapaHandoff(file)).toEqual(assignment);
});
