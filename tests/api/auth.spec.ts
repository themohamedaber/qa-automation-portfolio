import { expect, MAX_RESPONSE_TIME_MS, test } from '../../fixtures/api';
import { env } from '../../utils/env';
import { authFailureSchema, authSuccessSchema, expectToMatchSchema } from '../../utils/schemas';

test.describe('POST /auth', () => {
  test(
    'valid credentials return an auth token',
    { tag: ['@smoke', '@regression'] },
    async ({ bookingClient }) => {
      const { response, durationMs } = await bookingClient.createToken(
        env.apiUsername,
        env.apiPassword,
      );

      expect(response.status()).toBe(200);
      expectToMatchSchema(authSuccessSchema, await response.json());
      expect(durationMs).toBeLessThan(MAX_RESPONSE_TIME_MS);
    },
  );

  test(
    'invalid credentials return no token and a "Bad credentials" reason',
    { tag: '@regression' },
    async ({ bookingClient }) => {
      const { response } = await bookingClient.createToken(env.apiUsername, 'wrong-password');

      // The API signals failure in the body and still answers 200 (documented API behaviour).
      expect(response.status()).toBe(200);
      expectToMatchSchema(authFailureSchema, await response.json());
    },
  );
});
