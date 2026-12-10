import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { authApi } from '@/features/auth/api';
import { apiClient } from '@/infrastructure/http/apiClient';

vi.mock('@/features/auth/api', () => ({ authApi: { getCurrentUser: vi.fn(), signIn: vi.fn(), signOut: vi.fn() } }));
vi.mock('@/infrastructure/http/apiClient', () => ({ apiClient: { request: vi.fn() } }));

beforeEach(() => {
  vi.resetModules();
  vi.mocked(authApi.getCurrentUser).mockReset();
  vi.mocked(apiClient.request).mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('authenticated client composition', () => {
  test('imports one shared adapter without storage access or network activity', async () => {
    const storage = vi.spyOn(window, 'localStorage', 'get');
    const first = await import('@/app/authenticatedApiClient');
    const second = await import('@/app/authenticatedApiClient');
    expect(first.authenticatedApiClient).toBe(second.authenticatedApiClient);
    expect(storage).not.toHaveBeenCalled();
    expect(apiClient.request).not.toHaveBeenCalled();
    expect(authApi.getCurrentUser).not.toHaveBeenCalled();
    await expect(first.authenticatedApiClient.request('/api/example')).rejects.toMatchObject({
      failure: { kind: 'cancelled' },
    });
    expect(apiClient.request).not.toHaveBeenCalled();
  });

  test('uses the app-owned session and configured transport, invalidating that owner on protected401', async () => {
    const user = {
      id: '12345678-1234-1234-1234-123456789abc',
      email: 'person@example.invalid',
      displayName: 'Test Person',
      roles: [],
      capabilities: [],
    };
    vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce(user);
    const { authSession } = await import('@/app/authSession');
    const { authenticatedApiClient } = await import('@/app/authenticatedApiClient');
    await authSession.initialize();
    vi.mocked(apiClient.request).mockResolvedValueOnce({ synthetic: true });
    await expect(authenticatedApiClient.request('/api/example')).resolves.toEqual({ synthetic: true });
    expect(authSession.user.value).toEqual(user);
    const { ApiError } = await import('@/infrastructure/http/ApiError');
    const error = new ApiError({ kind: 'http', status: 401 });
    vi.mocked(apiClient.request).mockRejectedValueOnce(error);
    await expect(authenticatedApiClient.request('/api/example')).rejects.toBe(error);
    expect(authSession.state.value.status).toBe('unauthenticated');
    expect(authSession.user.value).toBeNull();
    expect(authApi.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(apiClient.request).toHaveBeenCalledTimes(2);
  });
});
