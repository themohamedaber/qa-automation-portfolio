import { expect, test } from '../../fixtures/a11y';
import customer from '../../test-data/customer.json';

/*
 * Each test first waits for a visible element that proves the page has rendered.
 * Scanning a half-loaded page would check less markup and could pass by accident.
 */
test.describe('Accessibility: no serious or critical axe violations', () => {
  test(
    'login page',
    { tag: ['@smoke', '@regression'] },
    async ({ loginPage, scanForBlockingViolations }) => {
      await loginPage.goto();
      await expect(loginPage.loginButton).toBeVisible();

      expect(await scanForBlockingViolations()).toEqual([]);
    },
  );

  test(
    'login page showing a validation error',
    { tag: '@regression' },
    async ({ loginPage, scanForBlockingViolations }) => {
      await loginPage.goto();
      await loginPage.loginButton.click();
      await expect(loginPage.errorMessage).toBeVisible();

      expect(await scanForBlockingViolations()).toEqual([]);
    },
  );

  test(
    'inventory page',
    { tag: '@regression' },
    async ({ loggedInInventoryPage, scanForBlockingViolations }) => {
      await expect(loggedInInventoryPage.itemNames.first()).toBeVisible();

      expect(await scanForBlockingViolations()).toEqual([]);
    },
  );

  test(
    'cart page with an item',
    { tag: '@regression' },
    async ({ loggedInInventoryPage: inventory, cartPage, scanForBlockingViolations }) => {
      await inventory.addToCart('Sauce Labs Backpack');
      await inventory.openCart();
      await expect(cartPage.itemNames).toHaveCount(1);

      expect(await scanForBlockingViolations()).toEqual([]);
    },
  );

  test.describe('checkout', () => {
    test.beforeEach(async ({ loggedInInventoryPage: inventory, cartPage }) => {
      await inventory.addToCart('Sauce Labs Backpack');
      await inventory.openCart();
      await cartPage.checkout();
    });

    test(
      'customer information form',
      { tag: '@regression' },
      async ({ checkoutPage, scanForBlockingViolations }) => {
        await expect(checkoutPage.title).toHaveText('Checkout: Your Information');

        expect(await scanForBlockingViolations()).toEqual([]);
      },
    );

    test(
      'order overview',
      { tag: '@regression' },
      async ({ checkoutPage, scanForBlockingViolations }) => {
        await checkoutPage.fillCustomerInfo(customer);
        await checkoutPage.continueToOverview();
        await expect(checkoutPage.totalLabel).toBeVisible();

        expect(await scanForBlockingViolations()).toEqual([]);
      },
    );
  });
});
