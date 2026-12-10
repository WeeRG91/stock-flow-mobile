import type { Mocked } from 'vitest';
import { describe, expect, test, vi } from 'vitest';
import { isReadonly, watch } from 'vue';

import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import type { LogoutIntent } from '@/features/auth/logoutIntent';
import { createAuthSession } from '@/features/auth/session';
import { ApiError } from '@/infrastructure/http/ApiError';

const user: CurrentUser = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
  capabilities: ['CatalogRead'],
};

function dependencies(): { api: Mocked<AuthApi>; intent: Mocked<LogoutIntent> } {
  return {
    api: {
      signIn: vi.fn<AuthApi['signIn']>(),
      getCurrentUser: vi.fn<AuthApi['getCurrentUser']>(),
      signOut: vi.fn<AuthApi['signOut']>(),
    },
    intent: {
      isPending: vi.fn(() => false),
      markPending: vi.fn(),
      clear: vi.fn(),
    },
  };
}

describe('session initialization', () => {
  test('constructs an isolated readonly state without accessing storage or the API', () => {
    const { api, intent } = dependencies();
    const session = createAuthSession(api, intent);
    expect(session.state.value).toEqual({ status: 'uninitialized' });
    expect(session.user.value).toBeNull();
    expect(isReadonly(session.state)).toBe(true);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    expect(api.signIn).not.toHaveBeenCalled();
    expect(api.signOut).not.toHaveBeenCalled();
    expect(intent.isPending).not.toHaveBeenCalled();
  });

  test('shares one initialization request and exposes no user before verification completes', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    const first = session.initialize();
    const second = session.initialize();
    expect(second).toBe(first);
    await Promise.resolve();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(session.state.value).toEqual({ status: 'checking' });
    expect(session.user.value).toBeNull();
    response.resolve(user);
    await first;
    expect(session.state.value).toEqual({ status: 'authenticated', user });
    expect(session.user.value).toEqual(user);
    expect(session.initialize()).toBe(first);
    await session.initialize();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(intent.markPending).not.toHaveBeenCalled();
    expect(intent.clear).not.toHaveBeenCalled();
    expect(api.signIn).not.toHaveBeenCalled();
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('blocks cookie restoration when logout is pending without clearing intent', async () => {
    const { api, intent } = dependencies();
    intent.isPending.mockReturnValue(true);
    const session = createAuthSession(api, intent);
    await session.initialize();
    expect(session.state.value).toEqual({
      status: 'logout-pending',
      message: 'Remote sign-out has not been confirmed. Retry sign-out before continuing.',
    });
    expect(session.user.value).toBeNull();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    expect(api.signIn).not.toHaveBeenCalled();
    expect(api.signOut).not.toHaveBeenCalled();
    expect(intent.clear).not.toHaveBeenCalled();
  });

  test('blocks session lookup if storage cannot be read and does not expose raw errors', async () => {
    const { api, intent } = dependencies();
    intent.isPending.mockImplementation(() => {
      throw new Error('Synthetic internal storage detail');
    });
    const session = createAuthSession(api, intent);
    await session.initialize();
    expect(session.state.value).toEqual({
      status: 'unavailable',
      message: 'Session storage is unavailable. Please try again.',
    });
    expect(session.user.value).toBeNull();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  test.each([
    { error: new ApiError({ kind: 'http', status: 401 }), status: 'unauthenticated' },
    { error: new ApiError({ kind: 'http', status: 403 }), status: 'unavailable' },
    { error: new ApiError({ kind: 'http', status: 500 }), status: 'unavailable' },
    { error: new ApiError({ kind: 'network' }), status: 'unavailable' },
    { error: new ApiError({ kind: 'timeout' }), status: 'unavailable' },
    { error: new ApiError({ kind: 'cancelled' }), status: 'unavailable' },
    { error: new ApiError({ kind: 'invalid-response' }), status: 'unavailable' },
    { error: new Error('Synthetic internal backend detail'), status: 'unavailable' },
  ])('classifies initialization failure $error.message as $status', async ({ error, status }) => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(error);
    const session = createAuthSession(api, intent);
    await expect(session.initialize()).resolves.toBeUndefined();
    expect(session.state.value.status).toBe(status);
    expect(session.user.value).toBeNull();
    if (session.state.value.status === 'unavailable') {
      expect(session.state.value.message).toBe('Unable to verify your session. Please try again.');
    }
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(api.signOut).not.toHaveBeenCalled();
    expect(intent.markPending).not.toHaveBeenCalled();
    expect(intent.clear).not.toHaveBeenCalled();
  });

  test('does not silently retry a failed startup when another consumer initializes', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    const session = createAuthSession(api, intent);
    const first = session.initialize();
    await first;
    expect(session.initialize()).toBe(first);
    await session.initialize();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('unavailable');
  });

  test('keeps state independent between session-owner instances', async () => {
    const first = dependencies();
    const second = dependencies();
    first.api.getCurrentUser.mockResolvedValueOnce(user);
    second.api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const authenticated = createAuthSession(first.api, first.intent);
    const anonymous = createAuthSession(second.api, second.intent);
    await Promise.all([authenticated.initialize(), anonymous.initialize()]);
    expect(authenticated.user.value).toEqual(user);
    expect(anonymous.user.value).toBeNull();
    expect(anonymous.state.value.status).toBe('unauthenticated');
  });
});

describe('session revalidation', () => {
  test('shares an initial check between explicit revalidation and startup', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    const explicit = session.revalidate();
    expect(session.initialize()).toBe(explicit);
    await Promise.resolve();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    response.resolve(user);
    await explicit;
    expect(session.user.value).toEqual(user);
  });

  test('retries an unavailable startup only on explicit request', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'network' })).mockResolvedValueOnce(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    expect(session.state.value.status).toBe('unavailable');
    await session.revalidate();
    expect(session.user.value).toEqual(user);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    await session.initialize();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('coalesces overlapping checks and replaces the previous user only after verification', async () => {
    const { api, intent } = dependencies();
    const refreshed = { ...user, id: 'abcdefab-1234-1234-1234-123456789abc', displayName: 'Another Person' };
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockResolvedValueOnce(user).mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const first = session.revalidate();
    expect(session.revalidate()).toBe(first);
    await Promise.resolve();
    expect(session.state.value.status).toBe('checking');
    expect(session.user.value).toBeNull();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    response.resolve(refreshed);
    await first;
    expect(session.user.value).toEqual(refreshed);
    expect(api.signIn).not.toHaveBeenCalled();
  });

  test('clears the previous user when a new check confirms401', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user).mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.revalidate();
    expect(session.state.value).toEqual({ status: 'unauthenticated' });
    expect(session.user.value).toBeNull();
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test.each([
    new ApiError({ kind: 'network' }),
    new ApiError({ kind: 'timeout' }),
    new ApiError({ kind: 'http', status: 403 }),
    new ApiError({ kind: 'http', status: 500 }),
  ])('does not claim authentication validity or invalidity after revalidation failure: $message', async (error) => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user).mockRejectedValueOnce(error);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.revalidate();
    expect(session.state.value.status).toBe('unavailable');
    expect(session.user.value).toBeNull();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    expect(api.signOut).not.toHaveBeenCalled();
    expect(intent.markPending).not.toHaveBeenCalled();
  });

  test('detects a pending logout marker introduced after startup without restoring a cookie session', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    intent.isPending.mockReturnValue(true);
    await session.revalidate();
    expect(session.state.value.status).toBe('logout-pending');
    expect(session.user.value).toBeNull();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    await session.revalidate();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(intent.clear).not.toHaveBeenCalled();
  });

  test('storage failure during a later check hides the old user and can be retried after recovery', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValue(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    intent.isPending.mockImplementationOnce(() => {
      throw new Error('Synthetic storage failure');
    });
    await session.revalidate();
    expect(session.state.value.status).toBe('unavailable');
    expect(session.user.value).toBeNull();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    await session.revalidate();
    expect(session.user.value).toEqual(user);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('permits a new explicit check after a failed check completes without an automatic retry', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser
      .mockResolvedValueOnce(user)
      .mockRejectedValueOnce(new ApiError({ kind: 'network' }))
      .mockResolvedValueOnce(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.revalidate();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    await session.revalidate();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(3);
    expect(session.user.value).toEqual(user);
  });
});

describe('session logout', () => {
  test('clears local identity immediately, persists intent before transport and coalesces duplicate logout', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    const response = Promise.withResolvers<void>();
    const order: string[] = [];
    const logoutStarted = Promise.withResolvers<void>();
    intent.markPending.mockImplementation(() => {
      order.push('marker');
    });
    api.signOut.mockImplementation(() => {
      order.push('remote');
      logoutStarted.resolve();
      return response.promise;
    });
    intent.clear.mockImplementation(() => {
      order.push('clear');
    });
    const session = createAuthSession(api, intent);
    await session.initialize();
    const first = session.signOut();
    expect(session.state.value.status).toBe('signing-out');
    expect(session.user.value).toBeNull();
    expect(session.signOut()).toBe(first);
    await logoutStarted.promise;
    expect(order).toEqual(['marker', 'remote']);
    expect(api.signOut).toHaveBeenCalledTimes(1);
    await session.revalidate();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    response.resolve();
    await first;
    expect(order).toEqual(['marker', 'remote', 'clear']);
    expect(session.state.value).toEqual({ status: 'unauthenticated' });
    await session.signOut();
    expect(api.signOut).toHaveBeenCalledTimes(1);
  });

  test('treats a rejected current credential as unauthenticated without claiming remote revocation', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.signOut();
    expect(session.state.value.status).toBe('unauthenticated');
    expect(session.user.value).toBeNull();
    expect(intent.clear).toHaveBeenCalledTimes(1);
    expect(api.signOut).toHaveBeenCalledTimes(1);
  });

  test.each([
    new ApiError({ kind: 'network' }),
    new ApiError({ kind: 'timeout' }),
    new ApiError({ kind: 'http', status: 400 }),
    new ApiError({ kind: 'http', status: 403 }),
    new ApiError({ kind: 'http', status: 500 }),
    new Error('Synthetic internal logout failure'),
  ])('keeps logout pending without automatic retries after $message', async (error) => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockRejectedValueOnce(error);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.signOut();
    expect(session.state.value).toEqual({
      status: 'logout-pending',
      message: 'Remote sign-out could not be confirmed. Please retry sign-out.',
    });
    expect(session.user.value).toBeNull();
    expect(intent.clear).not.toHaveBeenCalled();
    await session.revalidate();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(api.signOut).toHaveBeenCalledTimes(1);
  });

  test('blocks remote logout if persisting intent fails and permits an explicit retry', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    intent.markPending.mockImplementationOnce(() => {
      throw new Error('Synthetic quota failure');
    });
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.signOut();
    expect(session.user.value).toBeNull();
    expect(session.state.value).toEqual({
      status: 'logout-pending',
      message: 'Unable to save sign-out status. Sign-out is not confirmed. Please retry.',
    });
    expect(api.signOut).not.toHaveBeenCalled();
    expect(intent.clear).not.toHaveBeenCalled();
    await session.signOut();
    expect(api.signOut).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('unauthenticated');
  });

  test('keeps the app blocked after marker-removal failure until explicit reconciliation succeeds', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    intent.clear.mockImplementationOnce(() => {
      throw new Error('Synthetic remove failure');
    });
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.signOut();
    expect(session.state.value).toEqual({
      status: 'logout-pending',
      message: 'Unable to clear the pending sign-out status. Please retry.',
    });
    expect(session.user.value).toBeNull();
    await session.signOut();
    expect(intent.clear).toHaveBeenCalledTimes(2);
    expect(session.state.value.status).toBe('unauthenticated');
  });

  test('explicitly retries remote logout after network recovery without restoring the previous user', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockRejectedValueOnce(new ApiError({ kind: 'network' })).mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.signOut();
    expect(session.state.value.status).toBe('logout-pending');
    await session.signOut();
    expect(api.signOut).toHaveBeenCalledTimes(2);
    expect(intent.markPending).toHaveBeenCalledTimes(2);
    expect(intent.clear).toHaveBeenCalledTimes(1);
    expect(session.user.value).toBeNull();
    expect(session.state.value.status).toBe('unauthenticated');
  });

  test('aborts an in-flight check and ignores its late success after logout', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    const startup = session.initialize();
    await Promise.resolve();
    const signal = api.getCurrentUser.mock.calls[0]![0]!;
    await session.signOut();
    expect(signal.aborted).toBe(true);
    response.resolve(user);
    await startup;
    expect(session.state.value.status).toBe('unauthenticated');
    expect(session.user.value).toBeNull();
  });

  test.each([new ApiError({ kind: 'http', status: 401 }), new ApiError({ kind: 'network' })])(
    'ignores a stale check failure while remote sign-out is pending: $message',
    async (error) => {
      const { api, intent } = dependencies();
      const response = Promise.withResolvers<CurrentUser>();
      const remoteLogout = Promise.withResolvers<void>();
      api.getCurrentUser.mockReturnValueOnce(response.promise);
      api.signOut.mockReturnValueOnce(remoteLogout.promise);
      const session = createAuthSession(api, intent);
      const startup = session.initialize();
      await Promise.resolve();
      const logout = session.signOut();
      await Promise.resolve();
      response.reject(error);
      await startup;
      expect(session.state.value.status).toBe('signing-out');
      remoteLogout.reject(new ApiError({ kind: 'network' }));
      await logout;
      expect(session.state.value.status).toBe('logout-pending');
    },
  );

  test('cancels a queued revalidation before it sends a request after authenticated logout', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const check = session.revalidate();
    const logout = session.signOut();
    await Promise.all([check, logout]);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('unauthenticated');
  });

  test('logout also cancels a queued check when the previous state was unauthenticated', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 })).mockResolvedValueOnce(user);
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const check = session.revalidate();
    const logout = session.signOut();
    await Promise.all([check, logout]);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('unauthenticated');
    expect(session.user.value).toBeNull();
  });

  test('an old check cleanup cannot discard the new validation promise or its cancellation controller', async () => {
    const { api, intent } = dependencies();
    const oldResponse = Promise.withResolvers<CurrentUser>();
    const newResponse = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(oldResponse.promise).mockReturnValueOnce(newResponse.promise);
    api.signOut.mockResolvedValue(undefined);
    const session = createAuthSession(api, intent);
    const oldCheck = session.initialize();
    await Promise.resolve();
    await session.signOut();
    const newCheck = session.revalidate();
    await Promise.resolve();
    const newSignal = api.getCurrentUser.mock.calls[1]![0]!;
    oldResponse.resolve(user);
    await oldCheck;
    expect(session.revalidate()).toBe(newCheck);
    expect(session.state.value.status).toBe('checking');
    await session.signOut();
    expect(newSignal.aborted).toBe(true);
    newResponse.resolve(user);
    await newCheck;
    expect(session.user.value).toBeNull();
    expect(session.state.value.status).toBe('unauthenticated');
  });
});

describe('session login', () => {
  const credentials = { email: 'person@example.invalid', password: ' synthetic password ' };

  test('exposes no credentials or user while signing in and shares duplicate submissions', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const response = Promise.withResolvers<CurrentUser>();
    api.signIn.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const first = session.signIn(credentials);
    expect(session.state.value).toEqual({ status: 'authenticating' });
    expect(session.user.value).toBeNull();
    expect(session.signIn({ ...credentials, password: 'different synthetic password' })).toBe(first);
    await Promise.resolve();
    expect(api.signIn.mock.calls).toEqual([[credentials]]);
    await session.revalidate();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    response.resolve(user);
    await first;
    expect(session.state.value).toEqual({ status: 'authenticated', user });
    expect(session.user.value).toEqual(user);
    expect(intent.markPending).not.toHaveBeenCalled();
    expect(intent.clear).not.toHaveBeenCalled();
  });

  test('rejects sign-in before initialization without calling the API', async () => {
    const { api, intent } = dependencies();
    const session = createAuthSession(api, intent);
    await expect(session.signIn(credentials)).rejects.toThrow('Sign-in requires an unauthenticated session.');
    expect(session.state.value.status).toBe('uninitialized');
    expect(api.signIn).not.toHaveBeenCalled();
  });

  test('rejects sign-in while an initial check is in flight', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    const check = session.initialize();
    await Promise.resolve();
    await expect(session.signIn(credentials)).rejects.toThrow('Sign-in requires an unauthenticated session.');
    expect(api.signIn).not.toHaveBeenCalled();
    response.resolve(user);
    await check;
  });

  test('requires logout before replacing an authenticated account', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await expect(session.signIn(credentials)).rejects.toThrow('Sign-in requires an unauthenticated session.');
    expect(session.user.value).toEqual(user);
    expect(api.signIn).not.toHaveBeenCalled();
  });

  test('does not interpret unavailable session validity as permission to sign in', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    const session = createAuthSession(api, intent);
    await session.initialize();
    await expect(session.signIn(credentials)).rejects.toThrow('Sign-in requires an unauthenticated session.');
    expect(session.state.value.status).toBe('unavailable');
    expect(api.signIn).not.toHaveBeenCalled();
  });

  test('keeps rejected login unauthenticated and allows an explicit corrected attempt', async () => {
    const { api, intent } = dependencies();
    const error = new ApiError({ kind: 'http', status: 401 });
    api.getCurrentUser.mockRejectedValueOnce(error);
    api.signIn.mockRejectedValueOnce(error).mockResolvedValueOnce(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await expect(session.signIn(credentials)).rejects.toBe(error);
    expect(session.state.value.status).toBe('unauthenticated');
    expect(session.user.value).toBeNull();
    await session.signIn(credentials);
    expect(api.signIn).toHaveBeenCalledTimes(2);
    expect(session.user.value).toEqual(user);
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test.each([
    new ApiError({ kind: 'network' }),
    new ApiError({ kind: 'timeout' }),
    new ApiError({ kind: 'invalid-response' }),
    new ApiError({ kind: 'http', status: 403 }),
    new ApiError({ kind: 'http', status: 429 }),
    new ApiError({ kind: 'http', status: 500 }),
    new Error('Synthetic internal sign-in detail'),
  ])('does not establish an authenticated state after unverified sign-in: $message', async (error) => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    api.signIn.mockRejectedValueOnce(error);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await expect(session.signIn(credentials)).rejects.toBe(error);
    expect(session.state.value).toEqual({
      status: 'unavailable',
      message: 'Sign-in could not be verified. Check your session before continuing.',
    });
    expect(session.user.value).toBeNull();
    expect(api.signIn).toHaveBeenCalledTimes(1);
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('rechecks pending logout intent before issuing a login request', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const session = createAuthSession(api, intent);
    await session.initialize();
    intent.isPending.mockReturnValue(true);
    await session.signIn(credentials);
    expect(session.state.value.status).toBe('logout-pending');
    expect(api.signIn).not.toHaveBeenCalled();
    await expect(session.signIn(credentials)).rejects.toThrow('Complete sign-out before signing in.');
  });

  test('blocks login if the pending logout marker cannot be checked', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const session = createAuthSession(api, intent);
    await session.initialize();
    intent.isPending.mockImplementationOnce(() => {
      throw new Error('Synthetic storage failure');
    });
    await session.signIn(credentials);
    expect(session.state.value).toEqual({
      status: 'unavailable',
      message: 'Session storage is unavailable. Please try again.',
    });
    expect(api.signIn).not.toHaveBeenCalled();
  });

  test('a new login supersedes an anonymous-state check that is still queued', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    api.signIn.mockResolvedValueOnce(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const check = session.revalidate();
    await session.signIn(credentials);
    await check;
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(session.user.value).toEqual(user);
  });

  test('logout cancels login that has not started yet and still reconciles the cookie', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const login = session.signIn(credentials);
    const logout = session.signOut();
    expect(session.state.value.status).toBe('signing-out');
    await Promise.all([login, logout]);
    expect(api.signIn).not.toHaveBeenCalled();
    expect(api.signOut).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('unauthenticated');
  });

  test.each(['success', 'failure'] as const)(
    'logout waits for in-flight login %s without exposing its stale user or error',
    async (outcome) => {
      const { api, intent } = dependencies();
      api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
      const loginResponse = Promise.withResolvers<CurrentUser>();
      const markerWritten = Promise.withResolvers<void>();
      api.signIn.mockReturnValueOnce(loginResponse.promise);
      intent.markPending.mockImplementation(() => {
        markerWritten.resolve();
      });
      api.signOut.mockResolvedValueOnce(undefined);
      const session = createAuthSession(api, intent);
      await session.initialize();
      const exposedUsers: CurrentUser[] = [];
      const stop = watch(
        session.user,
        (value) => {
          if (value) exposedUsers.push(value);
        },
        { flush: 'sync' },
      );
      try {
        const login = session.signIn(credentials);
        await Promise.resolve();
        expect(api.signIn).toHaveBeenCalledTimes(1);
        const logout = session.signOut();
        expect(session.signOut()).toBe(logout);
        await markerWritten.promise;
        expect(api.signOut).not.toHaveBeenCalled();
        await expect(session.signIn(credentials)).rejects.toThrow('Complete sign-out before signing in.');
        if (outcome === 'success') {
          loginResponse.resolve(user);
        } else {
          loginResponse.reject(new ApiError({ kind: 'network' }));
        }
        await Promise.all([login, logout]);
        expect(exposedUsers).toEqual([]);
        expect(session.state.value.status).toBe('unauthenticated');
        expect(api.signOut).toHaveBeenCalledTimes(1);
        expect(intent.clear).toHaveBeenCalledTimes(1);
      } finally {
        stop();
      }
    },
  );

  test('a fresh login can establish a different identity only after logout finishes', async () => {
    const { api, intent } = dependencies();
    const anotherUser = { ...user, id: 'abcdefab-1234-1234-1234-123456789abc', displayName: 'Another Person' };
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    api.signIn.mockResolvedValueOnce(user).mockResolvedValueOnce(anotherUser);
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    await session.initialize();
    await session.signIn(credentials);
    await session.signOut();
    await session.signIn({ email: 'another@example.invalid', password: 'another synthetic password' });
    expect(session.user.value).toEqual(anotherUser);
    expect(api.signIn).toHaveBeenCalledTimes(2);
  });
});

describe('authenticated request contexts', () => {
  test('exposes no context before verification and reuses the verified context', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    expect(session.captureAuthenticatedContext()).toBeNull();
    const check = session.initialize();
    await Promise.resolve();
    expect(session.captureAuthenticatedContext()).toBeNull();
    response.resolve(user);
    await check;
    const context = session.captureAuthenticatedContext();
    expect(context).not.toBeNull();
    expect(context?.aborted).toBe(false);
    expect(session.captureAuthenticatedContext()).toBe(context);
  });

  test('a current unauthorized context clears identity once without remote logout', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValue(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const context = session.captureAuthenticatedContext()!;
    session.handleUnauthorized(new AbortController().signal);
    expect(session.user.value).toEqual(user);
    session.handleUnauthorized(context);
    session.handleUnauthorized(context);
    expect(context.aborted).toBe(true);
    expect(session.state.value.status).toBe('unauthenticated');
    expect(session.captureAuthenticatedContext()).toBeNull();
    expect(api.signOut).not.toHaveBeenCalled();
    expect(intent.markPending).not.toHaveBeenCalled();
  });

  test('revalidation immediately revokes the old context before its queued check runs', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValue(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const old = session.captureAuthenticatedContext()!;
    const check = session.revalidate();
    expect(old.aborted).toBe(true);
    expect(session.captureAuthenticatedContext()).toBeNull();
    await check;
    const current = session.captureAuthenticatedContext();
    expect(current).not.toBe(old);
    expect(current?.aborted).toBe(false);
    session.handleUnauthorized(old);
    expect(session.user.value).toEqual(user);
    expect(session.captureAuthenticatedContext()).toBe(current);
  });

  test('logout revokes context synchronously even when remote logout fails', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValue(user);
    api.signOut.mockRejectedValue(new ApiError({ kind: 'network' }));
    const session = createAuthSession(api, intent);
    await session.initialize();
    const context = session.captureAuthenticatedContext()!;
    const logout = session.signOut();
    expect(context.aborted).toBe(true);
    expect(session.captureAuthenticatedContext()).toBeNull();
    await logout;
    session.handleUnauthorized(context);
    expect(session.state.value.status).toBe('logout-pending');
  });

  test('a delayed unauthorized response cannot invalidate a new login for the same person', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValue(user);
    api.signIn.mockResolvedValue(user);
    const session = createAuthSession(api, intent);
    await session.initialize();
    const old = session.captureAuthenticatedContext()!;
    session.handleUnauthorized(old);
    await session.signIn({ email: user.email, password: 'synthetic password' });
    const current = session.captureAuthenticatedContext();
    expect(current).not.toBeNull();
    expect(current).not.toBe(old);
    session.handleUnauthorized(old);
    expect(session.user.value).toEqual(user);
    expect(session.captureAuthenticatedContext()).toBe(current);
  });

  test('failed verification never provides a replacement request context', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user).mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    const session = createAuthSession(api, intent);
    await session.initialize();
    const old = session.captureAuthenticatedContext()!;
    await session.revalidate();
    expect(old.aborted).toBe(true);
    expect(session.captureAuthenticatedContext()).toBeNull();
    session.handleUnauthorized(old);
    expect(session.state.value.status).toBe('unavailable');
  });
});
