import { expect } from '@playwright/test';
import { z } from 'zod';

/** ISO calendar date as the API returns it, e.g. "2027-01-31". */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const bookingSchema = z.strictObject({
  firstname: z.string(),
  lastname: z.string(),
  totalprice: z.number().int().nonnegative(),
  depositpaid: z.boolean(),
  bookingdates: z.strictObject({ checkin: isoDate, checkout: isoDate }),
  additionalneeds: z.string().optional(),
});

export const createBookingResponseSchema = z.strictObject({
  bookingid: z.number().int().positive(),
  booking: bookingSchema,
});

export const bookingIdListSchema = z.array(z.strictObject({ bookingid: z.number().int() }));

export const authSuccessSchema = z.strictObject({ token: z.string().min(1) });

export const authFailureSchema = z.strictObject({ reason: z.literal('Bad credentials') });

export type Booking = z.infer<typeof bookingSchema>;

/**
 * Validates `data` against `schema` and fails the test with a readable list of
 * every mismatch, then returns the data with its type narrowed by the schema.
 */
export function expectToMatchSchema<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  expect(result.success, result.success ? '' : z.prettifyError(result.error)).toBe(true);
  return result.data as z.infer<T>;
}
