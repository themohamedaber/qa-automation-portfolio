import type { Booking } from '../utils/schemas';

/**
 * Builds a valid booking. Each call gets a unique last name, so parallel tests
 * (and other people using the public demo API) never collide on the same data.
 */
export function buildBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    firstname: 'Jane',
    lastname: `Tester-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    totalprice: 250,
    depositpaid: true,
    bookingdates: { checkin: '2027-03-01', checkout: '2027-03-05' },
    additionalneeds: 'Breakfast',
    ...overrides,
  };
}
