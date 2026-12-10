import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { authApi } from '@/features/auth/api';

vi.mock('@/features/auth/api', () => ({ authApi: { signIn: vi.fn(), signOut: vi.fn(), getCurrentUser: vi.fn() } }));

beforeEach(() => {
  vi.resetModules();
  vi.mocked(authApi.getCurrentUser).mockReset();
  vi.mocked(authApi.signIn).mockReset();
  vi.mocked(authApi.signOut).mockReset();
});
afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.removeItem('stock-flow.logout-pending');
  vi.resetModules();
});

describe('application session composition', () => {
  test('constructs one shared owner without storage access or an API request', async () => {
    const storage = vi.spyOn(window, 'localStorage', 'get');
    const first = await import('@/app/authSession');
    const second = await import('@/app/authSession');
    expect(first.authSession).toBe(second.authSession);
    expect(first.authSession.state.value.status).toBe('uninitialized');
    expect(storage).not.toHaveBeenCalled();
    expect(authApi.getCurrentUser).not.toHaveBeenCalled();
    expect(authApi.signIn).not.toHaveBeenCalled();
    expect(authApi.signOut).not.toHaveBeenCalled();
  });

  test('uses the configured auth service only when explicitly initialized', async () => {
    const user = {
      id: '12345678-1234-1234-1234-123456789abc',
      email: 'person@example.invalid',
      displayName: 'Test Person',
      roles: [],
      capabilities: [],
    };
    vi.mocked(authApi.getCurrentUser).mockResolvedValueOnce(user);
    const { authSession } = await import('@/app/authSession');
    await authSession.initialize();
    expect(authSession.user.value).toEqual(user);
    expect(authApi.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('reads the actual logout-intent adapter and blocks startup restoration when a marker exists', async () => {
    window.localStorage.setItem('stock-flow.logout-pending', '1');
    const { authSession } = await import('@/app/authSession');
    await authSession.initialize();
    expect(authSession.state.value.status).toBe('logout-pending');
    expect(authApi.getCurrentUser).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('stock-flow.logout-pending')).toBe('1');
  });

  test('handles inaccessible storage during initialization without crashing module composition or calling the API', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('Synthetic blocked storage');
    });
    const { authSession } = await import('@/app/authSession');
    expect(authSession.state.value.status).toBe('uninitialized');
    await authSession.initialize();
    expect(authSession.state.value.status).toBe('unavailable');
    expect(authApi.getCurrentUser).not.toHaveBeenCalled();
  });
});
