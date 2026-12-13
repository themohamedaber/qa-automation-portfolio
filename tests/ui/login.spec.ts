import { expect, test } from '../../fixtures/pages';
import users from '../../test-data/users.json';
import { env } from '../../utils/env';

test.describe('Login', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test(
    'a standard user with valid credentials lands on the products page',
    { tag: ['@smoke', '@regression'] },
    async ({ page, loginPage, inventoryPage }) => {
      await loginPage.login('standard_user', env.saucePassword);

      await expect(page).toHaveURL(/inventory\.html/);
      await expect(inventoryPage.title).toHaveText('Products');
    },
  );

  for (const user of users) {
    if (user.canLogin) {
      test(
        `user "${user.username}" can log in`,
        { tag: '@regression' },
        async ({ loginPage, inventoryPage }) => {
          await loginPage.login(user.username, env.saucePassword);

          // performance_glitch_user is deliberately slow, so allow extra time here only.
          await expect(inventoryPage.title).toHaveText('Products', { timeout: 15_000 });
        },
      );
    } else {
      test(
        `user "${user.username}" is rejected with a clear error`,
        { tag: '@regression' },
        async ({ page, loginPage }) => {
          await loginPage.login(user.username, env.saucePassword);

          await expect(loginPage.errorMessage).toHaveText(user.expectedError ?? '');
          await expect(page).not.toHaveURL(/inventory\.html/);
        },
      );
    }
  }

  test(
    'a wrong password shows a credentials mismatch error',
    { tag: '@regression' },
    async ({ loginPage }) => {
      await loginPage.login('standard_user', 'wrong_password');

      await expect(loginPage.errorMessage).toHaveText(
        'Epic sadface: Username and password do not match any user in this service',
      );
    },
  );

  test(
    'submitting with both fields empty asks for the username',
    { tag: '@regression' },
    async ({ loginPage }) => {
      await loginPage.loginButton.click();

      await expect(loginPage.errorMessage).toHaveText('Epic sadface: Username is required');
    },
  );

  test(
    'submitting with only a username asks for the password',
    { tag: '@regression' },
    async ({ loginPage }) => {
      await loginPage.login('standard_user', '');

      await expect(loginPage.errorMessage).toHaveText('Epic sadface: Password is required');
    },
  );
});
