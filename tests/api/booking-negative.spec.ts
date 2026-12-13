import { expect, test } from '../../fixtures/api';
import { buildBooking } from '../../test-data/bookings';

const INVALID_TOKEN = 'not-a-real-token';
/** Far above any id the demo API hands out, so it never exists. */
const NON_EXISTENT_ID = 999_999_999;

test.describe('Booking negative cases', () => {
  test.describe('an invalid token is rejected with 403 and changes nothing', () => {
    test('on PUT', { tag: '@regression' }, async ({ bookingClient, existingBooking }) => {
      const { response } = await bookingClient.updateBooking(
        existingBooking.id,
        buildBooking({ firstname: 'Hacked' }),
        INVALID_TOKEN,
      );

      expect(response.status()).toBe(403);
      const { response: stored } = await bookingClient.getBooking(existingBooking.id);
      expect(await stored.json()).toEqual(existingBooking.booking);
    });

    test('on PATCH', { tag: '@regression' }, async ({ bookingClient, existingBooking }) => {
      const { response } = await bookingClient.partialUpdateBooking(
        existingBooking.id,
        { firstname: 'Hacked' },
        INVALID_TOKEN,
      );

      expect(response.status()).toBe(403);
      const { response: stored } = await bookingClient.getBooking(existingBooking.id);
      expect(await stored.json()).toEqual(existingBooking.booking);
    });

    test('on DELETE', { tag: '@regression' }, async ({ bookingClient, existingBooking }) => {
      const { response } = await bookingClient.deleteBooking(existingBooking.id, INVALID_TOKEN);

      expect(response.status()).toBe(403);
      const { response: stored } = await bookingClient.getBooking(existingBooking.id);
      expect(stored.status()).toBe(200);
    });
  });

  test.describe('a non-existent booking id', () => {
    test('returns 404 on GET', { tag: '@regression' }, async ({ bookingClient }) => {
      const { response } = await bookingClient.getBooking(NON_EXISTENT_ID);

      expect(response.status()).toBe(404);
    });

    test(
      'is refused on DELETE (the API answers 405 rather than 404)',
      { tag: '@regression' },
      async ({ bookingClient, authToken }) => {
        const { response } = await bookingClient.deleteBooking(NON_EXISTENT_ID, authToken);

        expect(response.status()).toBe(405);
      },
    );
  });

  test.describe('a booking with missing required fields', () => {
    test('is not created', { tag: '@regression' }, async ({ bookingClient }) => {
      const { response } = await bookingClient.createBooking({ firstname: 'OnlyAFirstName' });

      expect(response.ok()).toBe(false);
    });

    test('is rejected with 400 Bad Request', { tag: '@regression' }, async ({ bookingClient }) => {
      // Known defect: the API answers 500 Internal Server Error instead of a 400
      // that tells the client what is wrong. Documented in the README findings.
      // test.fail() keeps the suite green while the bug exists and turns red once it is fixed.
      test.fail();

      const { response } = await bookingClient.createBooking({ firstname: 'OnlyAFirstName' });

      expect(response.status()).toBe(400);
    });
  });
});
