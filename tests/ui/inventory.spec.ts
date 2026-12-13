import { expect, test } from '../../fixtures/pages';
import type { SortOption } from '../../pages/InventoryPage';
import products from '../../test-data/products.json';
import { formatPrice } from '../../utils/money';

const byName = (a: string, b: string) => a.localeCompare(b);
const names = products.map((product) => product.name);
const prices = products.map((product) => product.price);

/**
 * Expected order is derived from test-data, not read from the page,
 * so a sorting bug cannot make the test agree with itself.
 */
const nameSortCases: { option: SortOption; label: string; expected: string[] }[] = [
  { option: 'az', label: 'name A to Z', expected: [...names].sort(byName) },
  { option: 'za', label: 'name Z to A', expected: [...names].sort(byName).reverse() },
];

// Price sorts are checked on the price column only: two products share a price,
// and their relative order is not part of the requirement.
const priceSortCases: { option: SortOption; label: string; expected: number[] }[] = [
  { option: 'lohi', label: 'price low to high', expected: [...prices].sort((a, b) => a - b) },
  { option: 'hilo', label: 'price high to low', expected: [...prices].sort((a, b) => b - a) },
];

test.describe('Inventory', () => {
  test.describe('sorting', () => {
    for (const { option, label, expected } of nameSortCases) {
      test(
        `sorting by ${label} orders products by name`,
        { tag: '@regression' },
        async ({ loggedInInventoryPage: inventory }) => {
          await inventory.sortBy(option);

          await expect(inventory.itemNames).toHaveText(expected);
        },
      );
    }

    for (const { option, label, expected } of priceSortCases) {
      test(
        `sorting by ${label} orders products by price`,
        { tag: '@regression' },
        async ({ loggedInInventoryPage: inventory }) => {
          await inventory.sortBy(option);

          await expect(inventory.itemPrices).toHaveText(expected.map(formatPrice));
        },
      );
    }
  });

  test.describe('cart', () => {
    test(
      'adding a product shows a badge of 1 and turns its button into Remove',
      { tag: ['@smoke', '@regression'] },
      async ({ loggedInInventoryPage: inventory }) => {
        await inventory.addToCart('Sauce Labs Backpack');

        await expect(inventory.cartBadge).toHaveText('1');
        await expect(inventory.removeButton('Sauce Labs Backpack')).toBeVisible();
      },
    );

    test(
      'the cart badge counts every product added',
      { tag: '@regression' },
      async ({ loggedInInventoryPage: inventory }) => {
        await inventory.addToCart(
          'Sauce Labs Backpack',
          'Sauce Labs Bike Light',
          'Sauce Labs Onesie',
        );

        await expect(inventory.cartBadge).toHaveText('3');
      },
    );

    test(
      'removing the only product in the cart hides the badge',
      { tag: '@regression' },
      async ({ loggedInInventoryPage: inventory }) => {
        await inventory.addToCart('Sauce Labs Backpack');
        await expect(inventory.cartBadge).toHaveText('1');

        await inventory.removeFromCart('Sauce Labs Backpack');

        await expect(inventory.cartBadge).toBeHidden();
        await expect(inventory.addToCartButton('Sauce Labs Backpack')).toBeVisible();
      },
    );
  });
});
