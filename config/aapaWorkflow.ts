import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getEnvironment } from './environments';

export type AapaBranch = 'approval' | 'return' | 'groupChiefReturn';

export function aapaHandoffFile(branch: AapaBranch): string {
  const names = { approval: 'assigned-case.json', return: 'return-case.json', groupChiefReturn: 'group-chief-return-case.json' };
  return resolve(__dirname, '../artifacts/aapa-workflow', getEnvironment().name, names[branch]);
}

export async function readAapaHandoff(file: string): Promise<{ caseId: string; referenceNumber: string }> {
  let content: string;
  try {
    content = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    throw new Error(`AAPA prerequisite handoff is missing: ${file}. Run npm run test:hod -- --headed to create separate assigned and prepared cases for both HOD branches.`);
  }
  let assignment: unknown;
  try { assignment = JSON.parse(content); }
  catch { throw new Error(`AAPA prerequisite handoff contains invalid JSON: ${file}`); }
  if (!assignment || typeof assignment !== 'object' ||
      !('caseId' in assignment) || typeof assignment.caseId !== 'string' || !/^\d{4}-\d+$/.test(assignment.caseId) ||
      !('referenceNumber' in assignment) || typeof assignment.referenceNumber !== 'string' ||
      !/^[A-Za-z0-9]{4}(?:-[A-Za-z0-9]{4}){2}$/.test(assignment.referenceNumber)) {
    throw new Error(`AAPA prerequisite handoff must contain a valid caseId and referenceNumber: ${file}`);
  }
  return { caseId: assignment.caseId, referenceNumber: assignment.referenceNumber };
}
