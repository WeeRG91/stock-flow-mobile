import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

describe('configured apiClient', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  test('includes cookies for the validated API origin and normalizes a synthetic unauthorized response', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.invalid');
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('{"traceId":"synthetic-trace"}', { status: 401 }));
    vi.stubGlobal('fetch', transport);
    const { apiClient } = await import('@/infrastructure/http/apiClient');
    expect(transport).not.toHaveBeenCalled();
    await expect(apiClient.request('/api/auth/me')).rejects.toMatchObject({
      failure: { kind: 'http', status: 401, traceId: 'synthetic-trace' },
    });
    expect(String(transport.mock.calls[0]![0])).toBe('https://api.example.invalid/api/auth/me');
    expect(transport.mock.calls[0]![1]?.credentials).toBe('include');
  });

  test('fails initialization when configuration is absent without sending a request', async () => {
    vi.stubEnv('VITE_API_BASE_URL', undefined);
    const transport = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', transport);
    await expect(import('@/infrastructure/http/apiClient')).rejects.toThrow('API base URL is required.');
    expect(transport).not.toHaveBeenCalled();
  });
});
