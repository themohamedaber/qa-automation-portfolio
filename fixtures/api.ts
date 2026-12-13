import { test as base, expect } from '@playwright/test';
import { buildBooking } from '../test-data/bookings';
import { BookingClient } from '../utils/BookingClient';
import { env } from '../utils/env';
import { authSuccessSchema, createBookingResponseSchema, type Booking } from '../utils/schemas';

type ApiFixtures = {
  bookingClient: BookingClient;
  /** A valid auth token for write operations. */
  authToken: string;
  /** A booking created for this test only and deleted again afterwards. */
  existingBooking: { id: number; booking: Booking };
};

export const test = base.extend<ApiFixtures>({
  bookingClient: async ({ request }, use) => {
    await use(new BookingClient(request));
  },

  authToken: async ({ bookingClient }, use) => {
    const { response } = await bookingClient.createToken(env.apiUsername, env.apiPassword);
    const { token } = authSuccessSchema.parse(await response.json());
    await use(token);
  },

  existingBooking: async ({ bookingClient, authToken }, use) => {
    const booking = buildBooking();
    const { response } = await bookingClient.createBooking(booking);
    const { bookingid } = createBookingResponseSchema.parse(await response.json());

    await use({ id: bookingid, booking });

    // Teardown: leave the shared demo API as we found it. A test may already have
    // deleted the booking itself, so the result of this call is not asserted.
    await bookingClient.deleteBooking(bookingid, authToken);
  },
});

export { expect };

/**
 * Upper bound for a single request. Generous on purpose: this is a functional
 * check that nothing hangs. Load behaviour is measured separately with k6.
 */
export const MAX_RESPONSE_TIME_MS = 3000;
