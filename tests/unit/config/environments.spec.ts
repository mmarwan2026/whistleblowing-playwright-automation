import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { getEnvironment } from '../../../config/environments';

const keys = ['TEST_ENV', 'BASE_URL', 'STAFF_URL', 'CONFIG_TEST_BASE_URL', 'CONFIG_TEST_STAFF_URL'];
let original: Record<string, string | undefined>;

test.beforeEach(() => {
  original = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
  process.env.TEST_ENV = ' CONFIG_TEST ';
});

test.afterEach(() => {
  for (const key of keys) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
});

test('selected environment URLs override generic URLs and normalize whitespace and slashes', () => {
  process.env.BASE_URL = 'https://fallback.example.test';
  process.env.STAFF_URL = 'https://fallback.example.test/login';
  process.env.CONFIG_TEST_BASE_URL = ' https://public.example.test/ ';
  process.env.CONFIG_TEST_STAFF_URL = ' https://staff.example.test/login/// ';

  expect(getEnvironment()).toEqual({
    name: 'config_test',
    publicUrl: 'https://public.example.test',
    staffUrl: 'https://staff.example.test/login'
  });
});

test('blank environment URLs fall back to generic URLs', () => {
  process.env.CONFIG_TEST_BASE_URL = ' ';
  process.env.CONFIG_TEST_STAFF_URL = ' ';
  process.env.BASE_URL = 'https://fallback.example.test/';
  process.env.STAFF_URL = 'https://fallback.example.test/login';

  expect(getEnvironment().publicUrl).toBe('https://fallback.example.test');
  expect(getEnvironment().staffUrl).toBe('https://fallback.example.test/login');
});

test('missing URLs identify the selected environment setting', () => {
  expect(() => getEnvironment()).toThrow('CONFIG_TEST_BASE_URL or BASE_URL is required');
  process.env.CONFIG_TEST_BASE_URL = 'https://public.example.test';
  expect(() => getEnvironment()).toThrow('CONFIG_TEST_STAFF_URL or STAFF_URL is required');
});

for (const [description, publicUrl, expectedStatus, expectedOutput] of [
  ['accepts environment URLs without generic URLs', 'https://public.example.test', 0, 'Environment validation passed'],
  ['rejects an invalid selected URL', 'invalid-url', 1, 'Public URL must be a valid URL'],
  ['rejects a non-HTTP selected URL', 'file:///example', 1, 'Public URL must use http or https']
] as const) {
  test(`environment validator ${description}`, () => {
    const result = spawnSync(process.execPath, [
      path.resolve('node_modules/tsx/dist/cli.mjs'),
      path.resolve('scripts/validate-env.ts')
    ], {
      encoding: 'utf8',
      env: {
        ...process.env,
        DOTENV_CONFIG_PATH: path.resolve('tests/unit/config/nonexistent.env'),
        CONFIG_TEST_BASE_URL: publicUrl,
        CONFIG_TEST_STAFF_URL: 'https://staff.example.test',
        LEAD_INVESTIGATOR_USERNAME: 'test-user',
        LEAD_INVESTIGATOR_PASSWORD: 'test-password',
        STAFF_USERNAME: 'test-user',
        STAFF_PASSWORD: 'test-password',
        API_URL: ''
      }
    });

    expect(result.error).toBeUndefined();
    expect(result.stdout + result.stderr).toContain(expectedOutput);
    expect(result.status).toBe(expectedStatus);
  });
}
