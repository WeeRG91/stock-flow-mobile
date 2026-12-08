import { describe, expect, test } from 'vitest';

import { createApiConfig } from '@/infrastructure/http/apiConfig';
import { buildApiUrl } from '@/infrastructure/http/buildApiUrl';

const config = createApiConfig('https://localhost:7167/');

describe('buildApiUrl', () => {
  test('builds a URL for the configured API origin', () => {
    expect(buildApiUrl(config, '/api/auth/me').href).toBe('https://localhost:7167/api/auth/me');
  });

  test('encodes query data without allowing it to change the destination', () => {
    const url = buildApiUrl(config, '/api/inventory', {
      search: 'boxes & bolts / + # ? café',
      pageNumber: 1,
      isActive: false,
      quantity: 0,
      omitted: undefined,
      absent: null,
    });
    expect(url.origin).toBe(config.baseUrl);
    expect(url.pathname).toBe('/api/inventory');
    expect(url.searchParams.get('search')).toBe('boxes & bolts / + # ? café');
    expect(url.searchParams.get('pageNumber')).toBe('1');
    expect(url.searchParams.get('isActive')).toBe('false');
    expect(url.searchParams.get('quantity')).toBe('0');
    expect(url.searchParams.has('omitted')).toBe(false);
    expect(url.searchParams.has('absent')).toBe(false);
    expect(url.hash).toBe('');
  });

  test.each([
    'https://other.example.invalid/api/products',
    '//other.example.invalid/api/products',
    'api/products',
    '/products',
    '/api',
    '/api/products?page=1',
    '/api/products#fragment',
    '/api/\\products',
  ])('rejects unsupported endpoint syntax: %s', (path) => {
    expect(() => buildApiUrl(config, path)).toThrow(
      'Endpoint path must start with /api/ and contain no backslash, query or fragment.',
    );
  });

  test.each(['/api/../auth/me', '/api/%2e%2e/auth/me'])(
    'rejects normalized paths escaping the API prefix: %s',
    (path) => {
      expect(() => buildApiUrl(config, path)).toThrow(
        'Endpoint must remain within the configured API origin and path.',
      );
    },
  );

  test.each([NaN, Infinity, -Infinity])('rejects a nonfinite query number: %s', (pageNumber) => {
    expect(() => buildApiUrl(config, '/api/inventory', { pageNumber })).toThrow('Query numbers must be finite.');
  });

  test('does not retain query parameters across calls', () => {
    buildApiUrl(config, '/api/inventory', { pageNumber: 2 });
    expect(buildApiUrl(config, '/api/inventory').search).toBe('');
  });
});
