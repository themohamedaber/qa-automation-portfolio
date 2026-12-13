import { expect, MAX_RESPONSE_TIME_MS, test } from '../../fixtures/api';
import { buildBooking } from '../../test-data/bookings';
import {
  bookingIdListSchema,
  bookingSchema,
  createBookingResponseSchema,
  expectToMatchSchema,
} from '../../utils/schemas';

test.describe('Booking CRUD', () => {
  test(
    'POST /booking creates a booking and returns it with a new id',
    { tag: ['@smoke', '@regression'] },
    async ({ bookingClient, authToken }) => {
      const booking = buildBooking();

      const { response, durationMs } = await bookingClient.createBooking(booking);

      expect(response.status()).toBe(200);
      const body = expectToMatchSchema(createBookingResponseSchema, await response.json());
      expect(body.booking).toEqual(booking);
      expect(durationMs).toBeLessThan(MAX_RESPONSE_TIME_MS);

      await bookingClient.deleteBooking(body.bookingid, authToken);
    },
  );

  test(
    'GET /booking/:id returns the stored booking',
    { tag: ['@smoke', '@regression'] },
    async ({ bookingClient, existingBooking }) => {
      const { response, durationMs } = await bookingClient.getBooking(existingBooking.id);

      expect(response.status()).toBe(200);
      const body = expectToMatchSchema(bookingSchema, await response.json());
      expect(body).toEqual(existingBooking.booking);
      expect(durationMs).toBeLessThan(MAX_RESPONSE_TIME_MS);
    },
  );

  test(
    'GET /booking lists booking ids including a newly created one',
    { tag: '@regression' },
    async ({ bookingClient, existingBooking }) => {
      const { response, durationMs } = await bookingClient.getBookingIds();

      expect(response.status()).toBe(200);
      const ids = expectToMatchSchema(bookingIdListSchema, await response.json());
      expect(ids).toContainEqual({ bookingid: existingBooking.id });
      expect(durationMs).toBeLessThan(MAX_RESPONSE_TIME_MS);
    },
  );

  test(
    'PUT /booking/:id replaces every field of the booking',
    { tag: '@regression' },
    async ({ bookingClient, authToken, existingBooking }) => {
      const replacement = buildBooking({
        firstname: 'Updated',
        totalprice: 999,
        depositpaid: false,
        bookingdates: { checkin: '2027-06-10', checkout: '2027-06-20' },
        additionalneeds: 'Late checkout',
      });

      const { response, durationMs } = await bookingClient.updateBooking(
        existingBooking.id,
        replacement,
        authToken,
      );

      expect(response.status()).toBe(200);
      expect(expectToMatchSchema(bookingSchema, await response.json())).toEqual(replacement);
      expect(durationMs).toBeLessThan(MAX_RESPONSE_TIME_MS);

      const { response: stored } = await bookingClient.getBooking(existingBooking.id);
      expect(await stored.json()).toEqual(replacement);
    },
  );

  test(
    'PATCH /booking/:id changes only the fields sent',
    { tag: '@regression' },
    async ({ bookingClient, authToken, existingBooking }) => {
      const changes = { firstname: 'Patched', totalprice: 123 };

      const { response, durationMs } = await bookingClient.partialUpdateBooking(
        existingBooking.id,
        changes,
        authToken,
      );

      expect(response.status()).toBe(200);
      const body = expectToMatchSchema(bookingSchema, await response.json());
      expect(body).toEqual({ ...existingBooking.booking, ...changes });
      expect(durationMs).toBeLessThan(MAX_RESPONSE_TIME_MS);
    },
  );

  test(
    'DELETE /booking/:id removes the booking so it can no longer be fetched',
    { tag: '@regression' },
    async ({ bookingClient, authToken, existingBooking }) => {
      const { response, durationMs } = await bookingClient.deleteBooking(
        existingBooking.id,
        authToken,
      );

      // restful-booker documents 201 Created for a successful delete.
      expect(response.status()).toBe(201);
      expect(durationMs).toBeLessThan(MAX_RESPONSE_TIME_MS);

      const { response: afterDelete } = await bookingClient.getBooking(existingBooking.id);
      expect(afterDelete.status()).toBe(404);
    },
  );
});
