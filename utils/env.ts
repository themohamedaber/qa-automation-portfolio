import 'dotenv/config';

/**
 * Reads a required environment variable and fails fast with a clear message
 * instead of letting a test run against `undefined`.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable "${name}". Copy .env.example to .env and fill it in.`,
    );
  }
  return value;
}

export const env = {
  uiBaseUrl: required('UI_BASE_URL'),
  apiBaseUrl: required('API_BASE_URL'),
  saucePassword: required('SAUCE_PASSWORD'),
  apiUsername: required('API_USERNAME'),
  apiPassword: required('API_PASSWORD'),
} as const;
