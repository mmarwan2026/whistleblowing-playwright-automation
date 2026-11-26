import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import * as benchmarkData from '../../../data/similarity/SimilarityBenchmarkData';
import {
  SimilarityBaseReport,
  DifferentPersonEmailReport,
  DifferentPersonPhoneReport,
  DifferentPersonPositionReport,
  DifferentPersonCompanyReport,
  DifferentPersonDepartmentReport
} from '../../../data/similarity/SimilarityBenchmarkData';

test('Similarity category values exist in the captured current dropdown', () => {
  const inventory = JSON.parse(readFileSync('data/ui/public-ui-text.json', 'utf8'));
  const options = inventory.pages.find((page: { step: string }) => page.step.includes('category options')).frames[0].textBlocks as string[];
  for (const [name, value] of Object.entries(benchmarkData)) {
    const category = (value as { reportDetails?: { category?: string } })?.reportDetails?.category;
    if (category) expect(options, `${name} category must exist in the current UI`).toContain(category);
  }
});

test('Similarity overrides modify the renamed individual fields', () => {
  const original = SimilarityBaseReport.individualsInvolved.individuals![0];
  for (const [report, key] of [
    [DifferentPersonEmailReport, 'emailAddress'],
    [DifferentPersonPhoneReport, 'phoneNumber'],
    [DifferentPersonPositionReport, 'jobTitle'],
    [DifferentPersonCompanyReport, 'companyName'],
    [DifferentPersonDepartmentReport, 'departmentName']
  ] as const) {
    const individual = report.individualsInvolved.individuals![0];
    expect(individual[key], `${key} override should change the submitted field`).not.toBe(original[key]);
    for (const oldKey of ['email', 'phone', 'position', 'company', 'department']) {
      expect(individual).not.toHaveProperty(oldKey);
    }
  }
});
