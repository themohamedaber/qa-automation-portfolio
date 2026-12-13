import { expect, test } from '../../fixtures/pages';

test.describe('Cart', () => {
  test.beforeEach(async ({ loggedInInventoryPage: inventory }) => {
    await inventory.addToCart('Sauce Labs Backpack', 'Sauce Labs Bike Light');
    await inventory.openCart();
  });

  test(
    'the cart lists exactly the products that were added',
    { tag: ['@smoke', '@regression'] },
    async ({ cartPage }) => {
      await expect(cartPage.title).toHaveText('Your Cart');
      await expect(cartPage.itemNames).toHaveText(['Sauce Labs Backpack', 'Sauce Labs Bike Light']);
    },
  );

  test(
    'removing a product in the cart updates the list and the badge',
    { tag: '@regression' },
    async ({ cartPage }) => {
      await cartPage.removeItem('Sauce Labs Backpack');

      await expect(cartPage.itemNames).toHaveText(['Sauce Labs Bike Light']);
      await expect(cartPage.cartBadge).toHaveText('1');
    },
  );

  test(
    'continue shopping returns to the products page and keeps the cart',
    { tag: '@regression' },
    async ({ cartPage, inventoryPage }) => {
      await cartPage.continueShoppingButton.click();

      await expect(inventoryPage.title).toHaveText('Products');
      await expect(inventoryPage.cartBadge).toHaveText('2');
    },
  );
});
