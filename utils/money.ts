/** SauceDemo charges a flat 8% tax on the item total. */
const TAX_RATE = 0.08;

/** Formats a number as the site displays it, e.g. 9.5 -> "$9.50". */
export function formatPrice(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

/**
 * Calculates the expected order totals independently of the UI.
 * Works in whole cents to avoid floating-point rounding errors (0.1 + 0.2 !== 0.3).
 */
export function calculateOrderTotals(prices: number[]) {
  const subtotalCents = prices.reduce((sum, price) => sum + Math.round(price * 100), 0);
  const taxCents = Math.round(subtotalCents * TAX_RATE);
  return {
    subtotal: subtotalCents / 100,
    tax: taxCents / 100,
    total: (subtotalCents + taxCents) / 100,
  };
}
