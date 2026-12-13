import { check, sleep } from 'k6';
import http from 'k6/http';
import type { Options } from 'k6/options';

/*
 * Load test for the restful-booker booking API.
 *
 * Each virtual user (VU) repeats a realistic journey: create a booking, read it,
 * update it, then delete it, so the shared demo API is left as clean as it was.
 * The load is deliberately small (at most 5 VUs, about 12 requests per second at peak)
 * because this is a free public service that other people use too.
 */

const BASE_URL = __ENV.API_BASE_URL;
const USERNAME = __ENV.API_USERNAME;
const PASSWORD = __ENV.API_PASSWORD;

if (!BASE_URL || !USERNAME || !PASSWORD) {
  throw new Error('Set API_BASE_URL, API_USERNAME and API_PASSWORD (see .env.example).');
}

export const options: Options = {
  // Ramp up, hold a steady load, ramp down: 2 minutes in total.
  stages: [
    { duration: '30s', target: 5 },
    { duration: '1m', target: 5 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    // 95% of all requests must finish within 1 second.
    http_req_duration: ['p(95)<1000'],
    // Fewer than 1% of requests may fail. If the API starts failing, stop early
    // instead of continuing to load a service that is already struggling.
    http_req_failed: [{ threshold: 'rate<0.01', abortOnFail: true, delayAbortEval: '10s' }],
    // Functional checks inside the journey must pass at least 99% of the time.
    checks: ['rate>0.99'],
    // Reads should be faster than writes: give them their own, stricter budget.
    'http_req_duration{name:GET /booking/:id}': ['p(95)<800'],
  },
};

const JSON_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' };

/** Runs once before the test: get one auth token that every VU shares. */
export function setup(): { token: string } {
  const response = http.post(
    `${BASE_URL}/auth`,
    JSON.stringify({ username: USERNAME, password: PASSWORD }),
    { headers: JSON_HEADERS, tags: { name: 'POST /auth' } },
  );
  const token = response.json('token');
  if (typeof token !== 'string') {
    throw new Error(`Could not get an auth token: ${response.status} ${response.body as string}`);
  }
  return { token };
}

export default function bookingJourney({ token }: { token: string }): void {
  const writeHeaders = { ...JSON_HEADERS, Cookie: `token=${token}` };
  const booking = {
    firstname: 'Load',
    lastname: `Test-${__VU}-${__ITER}`,
    totalprice: 150,
    depositpaid: true,
    bookingdates: { checkin: '2027-05-01', checkout: '2027-05-03' },
    additionalneeds: 'None',
  };

  const created = http.post(`${BASE_URL}/booking`, JSON.stringify(booking), {
    headers: JSON_HEADERS,
    tags: { name: 'POST /booking' },
  });
  const bookingId = created.json('bookingid');
  const createdOk = check(created, {
    'create: status is 200': (r) => r.status === 200,
    'create: returns a booking id': () => typeof bookingId === 'number',
  });
  // Without an id there is nothing to read, update or delete in this iteration.
  if (!createdOk) return;

  // Tagging by route groups every id under one name in the results.
  const fetched = http.get(`${BASE_URL}/booking/${bookingId as number}`, {
    headers: JSON_HEADERS,
    tags: { name: 'GET /booking/:id' },
  });
  check(fetched, {
    'read: status is 200': (r) => r.status === 200,
    'read: returns the created booking': (r) => r.json('lastname') === booking.lastname,
  });

  const patched = http.patch(
    `${BASE_URL}/booking/${bookingId as number}`,
    JSON.stringify({ totalprice: 175 }),
    { headers: writeHeaders, tags: { name: 'PATCH /booking/:id' } },
  );
  check(patched, {
    'update: status is 200': (r) => r.status === 200,
    'update: price changed': (r) => r.json('totalprice') === 175,
  });

  const deleted = http.del(`${BASE_URL}/booking/${bookingId as number}`, null, {
    headers: writeHeaders,
    tags: { name: 'DELETE /booking/:id' },
  });
  check(deleted, { 'delete: status is 201': (r) => r.status === 201 });

  // Think time: a real client pauses between journeys.
  sleep(1);
}
