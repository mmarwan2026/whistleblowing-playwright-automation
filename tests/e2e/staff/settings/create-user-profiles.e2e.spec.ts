import { test, expect } from '@playwright/test';
import { LoginPage } from '../../../../pages/staff/LoginPage';
import { UsersProfilesPage } from '../../../../pages/staff/settings/UsersProfilesPage';

const users = [
  ['Sinan', 'Akman', 'o_Sakman', 'o_Sinan.Akman'],
  ['Salah', 'Fateen', 'o_Sfateen', 'o_Salah.Fateen'],
  ['Mostafa', 'Eleisawy', 'o_Meleisawy', 'o_Mostafa.Eleisawy'],
  ['Mohamed Magdy Ahmed', 'Issa', 'o_Missa', 'o_Mohamed.Issa'],
  ['Noureldin', 'Aly', 'o_Naly', 'o_Noureldin.Aly'],
  ['Mohamed', 'Marwan', 'o_Mmarwan', 'o_Mohamed.Marwan'],
  ['Menna', 'Azazy', 'o_Mazazy', 'o_Menna.Azazy']
] as const;

test.describe('Create user profiles @e2e @staff @users', () => {
  test.describe.configure({ retries: 0 });
  test.skip(process.env.CREATE_USER_PROFILES !== 'true', 'Set CREATE_USER_PROFILES=true to create live accounts.');
  test.skip(!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD, 'Admin credentials are required.');

  for (const [index, [firstName, lastName, username, email]] of users.entries()) {
    test(`create ${firstName} ${lastName}`, async ({ page }, testInfo) => {
      test.setTimeout(120_000);
      const suffix = Date.now().toString(36) + testInfo.parallelIndex;
      const uniqueUsername = `${username}_${suffix}`;
      const uniqueEmail = `${email}.${suffix}@RedSeaGlobal.com`;
      const login = new LoginPage(page);
      await login.open();
      await login.login(process.env.ADMIN_USERNAME!, process.env.ADMIN_PASSWORD!);
      await expect(page).not.toHaveURL(/\/login(?:[;/?#]|$)/i, { timeout: 60_000 });
      const profiles = new UsersProfilesPage(page);
      await profiles.open();
      await profiles.create({
        firstName, lastName, username: uniqueUsername, email: uniqueEmail,
        gender: index % 2 ? 'Female' : 'Male',
        location: `Test Location ${index + 1}`, mobile: `+1202555010${index + 1}`
      });
      await testInfo.attach('created-user', {
        body: JSON.stringify({ username: uniqueUsername, email: uniqueEmail, expiration: '2030-12-31' }),
        contentType: 'application/json'
      });
    });
  }
});
