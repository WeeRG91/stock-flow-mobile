import { beforeEach, describe, expect, test, vi } from 'vitest';

import { authApi, createAuthApi } from '@/features/auth/api';
import { ApiError } from '@/infrastructure/http/ApiError';
import { apiClient } from '@/infrastructure/http/apiClient';
import { createApiConfig } from '@/infrastructure/http/apiConfig';
import type { HttpClient } from '@/infrastructure/http/createHttpClient';
import { createHttpClient } from '@/infrastructure/http/createHttpClient';

vi.mock('@/infrastructure/http/apiClient', () => ({ apiClient: { request: vi.fn() } }));

const csrf = { requestToken: 'synthetic-csrf-token', headerName: 'X-CSRF-TOKEN' };
const profile = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
};
const currentUser = { ...profile, capabilities: ['CatalogRead'] };
const credentials = { email: '  person@example.invalid  ', password: ' synthetic password ' };

function successfulTransport(): ReturnType<typeof vi.fn<HttpClient['request']>> {
  return vi
    .fn<HttpClient['request']>()
    .mockResolvedValueOnce(csrf)
    .mockResolvedValueOnce(profile)
    .mockResolvedValueOnce(currentUser);
}

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
}

describe('authentication API', () => {
  beforeEach(() => vi.mocked(apiClient.request).mockReset());

  test('verifies the authenticated session after login and preserves the password exactly', async () => {
    const request = successfulTransport();
    const signal = new AbortController().signal;
    const result = await createAuthApi({ request }).signIn(credentials, signal);
    expect(result).toEqual(currentUser);
    expect(request.mock.calls).toEqual([
      ['/api/auth/csrf', { signal }],
      [
        '/api/auth/login',
        {
          method: 'POST',
          headers: { 'X-CSRF-TOKEN': csrf.requestToken },
          json: { email: 'person@example.invalid', password: ' synthetic password ' },
          signal,
        },
      ],
      ['/api/auth/me', { signal }],
    ]);
    expect(credentials.email).toBe('  person@example.invalid  ');
    expect(credentials.password).toBe(' synthetic password ');
  });

  test('compares GUID identity case-insensitively', async () => {
    const request = vi
      .fn<HttpClient['request']>()
      .mockResolvedValueOnce(csrf)
      .mockResolvedValueOnce({ ...profile, id: profile.id.toUpperCase() })
      .mockResolvedValueOnce(currentUser);
    await expect(createAuthApi({ request }).signIn(credentials)).resolves.toEqual(currentUser);
  });

  test('rejects a different authenticated identity', async () => {
    const request = vi
      .fn<HttpClient['request']>()
      .mockResolvedValueOnce(csrf)
      .mockResolvedValueOnce(profile)
      .mockResolvedValueOnce({ ...currentUser, id: 'abcdefab-1234-1234-1234-123456789abc' });
    await expect(createAuthApi({ request }).signIn(credentials)).rejects.toMatchObject({
      failure: { kind: 'invalid-response' },
    });
    expect(request).toHaveBeenCalledTimes(3);
  });

  test.each([
    { phase: 0, error: new ApiError({ kind: 'network' }) },
    { phase: 1, error: new ApiError({ kind: 'http', status: 401 }) },
    { phase: 1, error: new ApiError({ kind: 'http', status: 429 }) },
    { phase: 2, error: new ApiError({ kind: 'timeout' }) },
    { phase: 2, error: new ApiError({ kind: 'http', status: 401 }) },
  ])('stops without retry after failure at phase $phase: $error.message', async ({ phase, error }) => {
    const responses = [csrf, profile, currentUser];
    const request = vi.fn<HttpClient['request']>();
    for (let index = 0; index < phase; index += 1) {
      request.mockResolvedValueOnce(responses[index]);
    }
    request.mockRejectedValueOnce(error);
    await expect(createAuthApi({ request }).signIn(credentials)).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(phase + 1);
  });

  test.each([0, 1, 2])('rejects malformed phase %i before continuing or returning success', async (phase) => {
    const responses = [csrf, profile, currentUser];
    const request = vi.fn<HttpClient['request']>();
    for (let index = 0; index < phase; index += 1) {
      request.mockResolvedValueOnce(responses[index]);
    }
    request.mockResolvedValueOnce({ unexpected: 'synthetic' });
    await expect(createAuthApi({ request }).signIn(credentials)).rejects.toMatchObject({
      failure: { kind: 'invalid-response' },
    });
    expect(request).toHaveBeenCalledTimes(phase + 1);
  });

  test('uses the configured client without making requests during composition', async () => {
    const request = vi.mocked(apiClient.request);
    expect(request).not.toHaveBeenCalled();
    request.mockResolvedValueOnce(csrf).mockResolvedValueOnce(profile).mockResolvedValueOnce(currentUser);
    await expect(authApi.signIn(credentials)).resolves.toEqual(currentUser);
    expect(request).toHaveBeenCalledTimes(3);
  });

  test('integrates JSON, credentials and CSRF headers through the real HTTP client using synthetic Fetch', async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(csrf))
      .mockResolvedValueOnce(jsonResponse(profile))
      .mockResolvedValueOnce(jsonResponse(currentUser));
    const client = createHttpClient(createApiConfig('https://api.example.invalid'), transport, {
      credentials: 'include',
    });
    await expect(createAuthApi(client).signIn(credentials)).resolves.toEqual(currentUser);
    expect(transport.mock.calls.map(([url]) => String(url))).toEqual([
      'https://api.example.invalid/api/auth/csrf',
      'https://api.example.invalid/api/auth/login',
      'https://api.example.invalid/api/auth/me',
    ]);
    for (const [, init] of transport.mock.calls) {
      expect(init).toMatchObject({ credentials: 'include', redirect: 'error' });
      expect(new Headers(init?.headers).has('Authorization')).toBe(false);
    }
    const login = transport.mock.calls[1]![1];
    expect(login?.method).toBe('POST');
    expect(new Headers(login?.headers).get('X-CSRF-TOKEN')).toBe(csrf.requestToken);
    expect(new Headers(login?.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(login?.body))).toEqual({
      email: 'person@example.invalid',
      password: credentials.password,
    });
    expect(new Headers(transport.mock.calls[2]![1]?.headers).has('X-CSRF-TOKEN')).toBe(false);
  });

  test('an already-cancelled attempt sends no network request', async () => {
    const transport = vi.fn<typeof fetch>();
    const client = createHttpClient(createApiConfig('https://api.example.invalid'), transport, {
      credentials: 'include',
    });
    const controller = new AbortController();
    controller.abort();
    await expect(createAuthApi(client).signIn(credentials, controller.signal)).rejects.toMatchObject({
      failure: { kind: 'cancelled' },
    });
    expect(transport).not.toHaveBeenCalled();
  });
});
