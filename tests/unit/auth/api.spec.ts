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

describe('current-user API', () => {
  test('validates the current profile and forwards cancellation without signing in', async () => {
    const request = vi.fn<HttpClient['request']>().mockResolvedValue(currentUser);
    const signal = new AbortController().signal;
    await expect(createAuthApi({ request }).getCurrentUser(signal)).resolves.toEqual(currentUser);
    expect(request.mock.calls).toEqual([['/api/auth/me', { signal }]]);
  });

  test.each([null, {}, { ...currentUser, capabilities: null }])(
    'rejects malformed current-user response %#',
    async (value) => {
      const request = vi.fn<HttpClient['request']>().mockResolvedValue(value);
      await expect(createAuthApi({ request }).getCurrentUser()).rejects.toMatchObject({
        failure: { kind: 'invalid-response' },
      });
      expect(request).toHaveBeenCalledTimes(1);
    },
  );

  test.each([
    new ApiError({ kind: 'http', status: 401 }),
    new ApiError({ kind: 'http', status: 403 }),
    new ApiError({ kind: 'network' }),
  ])('preserves current-user failure for the session owner: $message', async (error) => {
    const request = vi.fn<HttpClient['request']>().mockRejectedValue(error);
    await expect(createAuthApi({ request }).getCurrentUser()).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('logout API', () => {
  test('obtains a fresh CSRF token for each logout and sends no credentials in the body', async () => {
    const signal = new AbortController().signal;
    const secondCsrf = { ...csrf, requestToken: 'synthetic-new-identity-csrf' };
    const request = vi
      .fn<HttpClient['request']>()
      .mockResolvedValueOnce(csrf)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(secondCsrf)
      .mockResolvedValueOnce(undefined);
    const api = createAuthApi({ request });
    await expect(api.signOut(signal)).resolves.toBeUndefined();
    await expect(api.signOut(signal)).resolves.toBeUndefined();
    expect(request.mock.calls).toEqual([
      ['/api/auth/csrf', { signal }],
      ['/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-TOKEN': csrf.requestToken }, signal }],
      ['/api/auth/csrf', { signal }],
      ['/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-TOKEN': secondCsrf.requestToken }, signal }],
    ]);
  });

  test('rejects malformed CSRF data before sending logout', async () => {
    const request = vi.fn<HttpClient['request']>().mockResolvedValue({ ...csrf, headerName: 'Authorization' });
    await expect(createAuthApi({ request }).signOut()).rejects.toMatchObject({ failure: { kind: 'invalid-response' } });
    expect(request).toHaveBeenCalledTimes(1);
  });

  test('does not send logout if CSRF retrieval fails', async () => {
    const error = new ApiError({ kind: 'network' });
    const request = vi.fn<HttpClient['request']>().mockRejectedValue(error);
    await expect(createAuthApi({ request }).signOut()).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
  });

  test.each([
    new ApiError({ kind: 'http', status: 400 }),
    new ApiError({ kind: 'http', status: 401 }),
    new ApiError({ kind: 'http', status: 403 }),
    new ApiError({ kind: 'http', status: 500 }),
    new ApiError({ kind: 'network' }),
    new ApiError({ kind: 'timeout' }),
    new ApiError({ kind: 'cancelled' }),
  ])('leaves logout failure interpretation to the session owner without retry: $message', async (error) => {
    const request = vi.fn<HttpClient['request']>().mockResolvedValueOnce(csrf).mockRejectedValueOnce(error);
    await expect(createAuthApi({ request }).signOut()).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(2);
  });

  test.each([null, {}, { success: true }])(
    'rejects an unexpected logout payload %# instead of claiming confirmed success',
    async (value) => {
      const request = vi.fn<HttpClient['request']>().mockResolvedValueOnce(csrf).mockResolvedValueOnce(value);
      await expect(createAuthApi({ request }).signOut()).rejects.toMatchObject({
        failure: { kind: 'invalid-response' },
      });
      expect(request).toHaveBeenCalledTimes(2);
    },
  );

  test('handles actual HTTP204 through the real executor with cookies and CSRF', async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(csrf))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = createHttpClient(createApiConfig('https://api.example.invalid'), transport, {
      credentials: 'include',
    });
    await expect(createAuthApi(client).signOut()).resolves.toBeUndefined();
    expect(transport).toHaveBeenCalledTimes(2);
    expect(String(transport.mock.calls[1]![0])).toBe('https://api.example.invalid/api/auth/logout');
    const options = transport.mock.calls[1]![1];
    expect(options).toMatchObject({ method: 'POST', credentials: 'include', redirect: 'error' });
    expect(new Headers(options?.headers).get('X-CSRF-TOKEN')).toBe(csrf.requestToken);
    expect(options?.body).toBeUndefined();
  });

  test('cancellation during CSRF retrieval prevents the logout POST', async () => {
    const controller = new AbortController();
    const transport = vi.fn<typeof fetch>().mockImplementationOnce(async () => {
      controller.abort();
      return jsonResponse(csrf);
    });
    const client = createHttpClient(createApiConfig('https://api.example.invalid'), transport, {
      credentials: 'include',
    });
    await expect(createAuthApi(client).signOut(controller.signal)).rejects.toMatchObject({
      failure: { kind: 'cancelled' },
    });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  test.each(['getCurrentUser', 'signOut'] as const)('pre-aborted %s sends no network request', async (operation) => {
    const controller = new AbortController();
    controller.abort();
    const transport = vi.fn<typeof fetch>();
    const client = createHttpClient(createApiConfig('https://api.example.invalid'), transport, {
      credentials: 'include',
    });
    await expect(createAuthApi(client)[operation](controller.signal)).rejects.toMatchObject({
      failure: { kind: 'cancelled' },
    });
    expect(transport).not.toHaveBeenCalled();
  });
});
