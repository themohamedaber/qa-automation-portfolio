import { expect, test } from '../../fixtures/pages';
import type { CustomerInfo } from '../../pages/CheckoutPage';
import customer from '../../test-data/customer.json';
import products from '../../test-data/products.json';
import { calculateOrderTotals, formatPrice } from '../../utils/money';

const orderedProducts = products.filter((product) =>
  ['Sauce Labs Backpack', 'Sauce Labs Bike Light', 'Sauce Labs Fleece Jacket'].includes(
    product.name,
  ),
);

const missingFieldCases: { missing: keyof CustomerInfo; error: string }[] = [
  { missing: 'firstName', error: 'Error: First Name is required' },
  { missing: 'lastName', error: 'Error: Last Name is required' },
  { missing: 'postalCode', error: 'Error: Postal Code is required' },
];

test.describe('Checkout', () => {
  test.beforeEach(async ({ loggedInInventoryPage: inventory, cartPage }) => {
    await inventory.addToCart(...orderedProducts.map((product) => product.name));
    await inventory.openCart();
    await cartPage.checkout();
  });

  test(
    'a customer can complete an order from cart to confirmation',
    { tag: ['@smoke', '@regression'] },
    async ({ page, checkoutPage }) => {
      await checkoutPage.fillCustomerInfo(customer);
      await checkoutPage.continueToOverview();
      await expect(checkoutPage.title).toHaveText('Checkout: Overview');

      await checkoutPage.finish();

      await expect(page).toHaveURL(/checkout-complete\.html/);
      await expect(checkoutPage.confirmationHeader).toHaveText('Thank you for your order!');
    },
  );

  test(
    'the overview shows item total, 8% tax and grand total for the cart',
    { tag: '@regression' },
    async ({ checkoutPage }) => {
      const expected = calculateOrderTotals(orderedProducts.map((product) => product.price));

      await checkoutPage.fillCustomerInfo(customer);
      await checkoutPage.continueToOverview();

      await expect(checkoutPage.subtotalLabel).toHaveText(
        `Item total: ${formatPrice(expected.subtotal)}`,
      );
      await expect(checkoutPage.taxLabel).toHaveText(`Tax: ${formatPrice(expected.tax)}`);
      await expect(checkoutPage.totalLabel).toHaveText(`Total: ${formatPrice(expected.total)}`);
    },
  );

  for (const { missing, error } of missingFieldCases) {
    test(
      `checkout is blocked when ${missing} is missing`,
      { tag: '@regression' },
      async ({ checkoutPage }) => {
        await checkoutPage.fillCustomerInfo({ ...customer, [missing]: '' });
        await checkoutPage.continueToOverview();

        await expect(checkoutPage.errorMessage).toHaveText(error);
        await expect(checkoutPage.title).toHaveText('Checkout: Your Information');
      },
    );
  }
});
