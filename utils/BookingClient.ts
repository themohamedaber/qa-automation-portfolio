import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { Booking } from './schemas';

/** Playwright's APIResponse has no timing data, so the client measures it. */
export interface TimedResponse {
  response: APIResponse;
  durationMs: number;
}

/**
 * Thin wrapper around the restful-booker endpoints. It only sends requests;
 * all assertions stay in the tests so each test shows what it checks.
 */
export class BookingClient {
  constructor(private readonly request: APIRequestContext) {}

  createToken(username: string, password: string): Promise<TimedResponse> {
    return this.timed(() => this.request.post('/auth', { data: { username, password } }));
  }

  getBookingIds(): Promise<TimedResponse> {
    return this.timed(() => this.request.get('/booking'));
  }

  getBooking(id: number): Promise<TimedResponse> {
    return this.timed(() => this.request.get(`/booking/${id}`));
  }

  createBooking(booking: Partial<Booking>): Promise<TimedResponse> {
    return this.timed(() => this.request.post('/booking', { data: booking }));
  }

  updateBooking(id: number, booking: Booking, token: string): Promise<TimedResponse> {
    return this.timed(() =>
      this.request.put(`/booking/${id}`, { data: booking, headers: this.authHeader(token) }),
    );
  }

  partialUpdateBooking(
    id: number,
    changes: Partial<Booking>,
    token: string,
  ): Promise<TimedResponse> {
    return this.timed(() =>
      this.request.patch(`/booking/${id}`, { data: changes, headers: this.authHeader(token) }),
    );
  }

  deleteBooking(id: number, token: string): Promise<TimedResponse> {
    return this.timed(() =>
      this.request.delete(`/booking/${id}`, { headers: this.authHeader(token) }),
    );
  }

  /** restful-booker expects the auth token as a cookie on write requests. */
  private authHeader(token: string): Record<string, string> {
    return { Cookie: `token=${token}` };
  }

  private async timed(send: () => Promise<APIResponse>): Promise<TimedResponse> {
    const start = performance.now();
    const response = await send();
    return { response, durationMs: Math.round(performance.now() - start) };
  }
}
