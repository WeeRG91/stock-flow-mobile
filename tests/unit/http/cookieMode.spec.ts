import { describe, expect, test, vi } from 'vitest';

import { createApiConfig } from '@/infrastructure/http/apiConfig';
import type { HttpClientOptions } from '@/infrastructure/http/createHttpClient';
import { createHttpClient } from '@/infrastructure/http/createHttpClient';

const config = createApiConfig('https://localhost:7167');

describe('HTTP client cookie mode', () => {
  test.each(['omit', 'include'] as const)(
    'uses the explicitly configured %s mode only for the API destination',
    async (credentials) => {
      const transport = vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response('{}', { headers: { 'Content-Type': 'application/json' } }));
      const client = createHttpClient(config, transport, { credentials });
      await client.request('/api/auth/csrf');
      expect(String(transport.mock.calls[0]![0])).toBe('https://localhost:7167/api/auth/csrf');
      expect(transport.mock.calls[0]![1]).toMatchObject({ credentials, redirect: 'error' });
      expect(new Headers(transport.mock.calls[0]![1]?.headers).has('Authorization')).toBe(false);
    },
  );

  test.each(['https://other.example.invalid/api/auth/me', '//other.example.invalid/api/auth/me', '/api/../outside'])(
    'rejects unsafe destination %s before credentialed Fetch',
    async (path) => {
      const transport = vi.fn<typeof fetch>();
      const client = createHttpClient(config, transport, { credentials: 'include' });
      await expect(client.request(path)).rejects.toThrow();
      expect(transport).not.toHaveBeenCalled();
    },
  );

  test('rejects unsupported runtime credential configuration', () => {
    const transport = vi.fn<typeof fetch>();
    const invalid = { credentials: 'same-origin' } as unknown as HttpClientOptions;
    expect(() => createHttpClient(config, transport, invalid)).toThrow('Unsupported HTTP credential mode.');
    expect(transport).not.toHaveBeenCalled();
  });

  test('does not follow a credentialed redirect or retry transport failure', async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Synthetic redirect rejection'));
    const client = createHttpClient(config, transport, { credentials: 'include' });
    await expect(client.request('/api/auth/csrf')).rejects.toMatchObject({ failure: { kind: 'network' } });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(transport.mock.calls[0]![1]?.redirect).toBe('error');
  });
});
