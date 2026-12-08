import { describe, expect, test } from 'vitest';

import { createApiConfig } from '@/infrastructure/http/apiConfig';

describe('createApiConfig', () => {
  test.each([
    ['https://localhost:7167', 'https://localhost:7167'],
    ['  https://localhost:7167/  ', 'https://localhost:7167'],
    ['https://api.example.invalid:443/', 'https://api.example.invalid'],
  ])('normalizes the HTTPS origin %s', (input, expected) => {
    expect(createApiConfig(input)).toEqual({ baseUrl: expected });
  });

  test.each([undefined, null, 7167, '', '   '])('rejects missing or non-string configuration: %s', (input) => {
    expect(() => createApiConfig(input)).toThrow('API base URL is required.');
  });

  test.each(['http://localhost:5290', '//localhost:7167', 'localhost:7167', 'javascript:alert(1)'])(
    'rejects a value without an explicit HTTPS scheme: %s',
    (input) => {
      expect(() => createApiConfig(input)).toThrow('API base URL must use HTTPS.');
    },
  );

  test.each(['https://', 'https://local host:7167', 'https://localhost:99999'])(
    'rejects malformed HTTPS configuration: %s',
    (input) => {
      expect(() => createApiConfig(input)).toThrow('API base URL is invalid.');
    },
  );

  test.each([
    'https://demo:synthetic@localhost:7167',
    'https://localhost:7167/api',
    'https://localhost:7167/?page=1',
    'https://localhost:7167/#section',
  ])('rejects configuration containing more than an origin: %s', (input) => {
    expect(() => createApiConfig(input)).toThrow(
      'API base URL must contain only an HTTPS origin, without credentials, a path, query or fragment.',
    );
  });
});
