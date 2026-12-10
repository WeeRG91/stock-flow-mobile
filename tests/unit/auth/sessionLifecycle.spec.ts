import type { StateChangeListener } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { flushPromises } from '@vue/test-utils';
import type { Mocked } from 'vitest';
import { describe, expect, test, vi } from 'vitest';
import { isReadonly } from 'vue';

import type { AppStateEvents } from '@/app/sessionLifecycle';
import { registerSessionLifecycle } from '@/app/sessionLifecycle';
import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import type { AuthSession } from '@/features/auth/session';
import { createAuthSession } from '@/features/auth/session';
import { ApiError } from '@/infrastructure/http/ApiError';

const user: CurrentUser = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: [],
  capabilities: [],
};

function harness(): {
  api: Mocked<AuthApi>;
  session: AuthSession;
  events: Mocked<AppStateEvents>;
  handle: Mocked<PluginListenerHandle>;
  emit: (isActive: boolean) => void;
} {
  const api: Mocked<AuthApi> = { signIn: vi.fn(), signOut: vi.fn(), getCurrentUser: vi.fn().mockResolvedValue(user) };
  const session = createAuthSession(api, { isPending: () => false, markPending: vi.fn(), clear: vi.fn() });
  const handle: Mocked<PluginListenerHandle> = { remove: vi.fn().mockResolvedValue(undefined) };
  let callback: StateChangeListener | undefined;
  const events: Mocked<AppStateEvents> = {
    addListener: vi.fn<AppStateEvents['addListener']>().mockImplementation(async (_name, listener) => {
      callback = listener;
      return handle;
    }),
  };
  return {
    api,
    session,
    events,
    handle,
    emit: (isActive): void => {
      callback?.({ isActive });
    },
  };
}

describe('foreground session lifecycle', () => {
  test('registers exactly one app-state listener without making an initialization request', async () => {
    const { api, session, events, handle } = harness();
    const lifecycle = registerSessionLifecycle(session, events);
    expect(lifecycle.status.value).toBe('starting');
    expect(isReadonly(lifecycle.status)).toBe(true);
    await lifecycle.ready;
    expect(lifecycle.status.value).toBe('ready');
    expect(events.addListener).toHaveBeenCalledTimes(1);
    expect(events.addListener).toHaveBeenCalledWith('appStateChange', expect.any(Function));
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    await lifecycle.dispose();
    expect(handle.remove).toHaveBeenCalledTimes(1);
  });

  test('ignores background notifications and duplicate foreground notifications after validation finishes', async () => {
    const { api, session, events, emit } = harness();
    const lifecycle = registerSessionLifecycle(session, events);
    await lifecycle.ready;
    emit(false);
    emit(false);
    await flushPromises();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    emit(true);
    await flushPromises();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(session.user.value).toEqual(user);
    emit(true);
    await flushPromises();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    emit(false);
    emit(true);
    await flushPromises();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    await lifecycle.dispose();
  });

  test('coalesces overlapping foreground checks through the existing session owner', async () => {
    const { api, session, events, emit } = harness();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    const lifecycle = registerSessionLifecycle(session, events);
    await lifecycle.ready;
    emit(true);
    emit(false);
    emit(true);
    await flushPromises();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('checking');
    response.resolve(user);
    await flushPromises();
    expect(session.user.value).toEqual(user);
    await lifecycle.dispose();
  });

  test('a rejected session on foreground clears the old user through the owner', async () => {
    const { api, session, events, emit } = harness();
    await session.initialize();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const lifecycle = registerSessionLifecycle(session, events);
    await lifecycle.ready;
    emit(false);
    emit(true);
    await flushPromises();
    expect(session.state.value.status).toBe('unauthenticated');
    expect(session.user.value).toBeNull();
    expect(api.signOut).not.toHaveBeenCalled();
    await lifecycle.dispose();
  });

  test('does not undo a pending logout on foreground', async () => {
    const { api, session, events, emit } = harness();
    await session.initialize();
    api.signOut.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    await session.signOut();
    const lifecycle = registerSessionLifecycle(session, events);
    await lifecycle.ready;
    emit(false);
    emit(true);
    await flushPromises();
    expect(session.state.value.status).toBe('logout-pending');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    await lifecycle.dispose();
  });

  test('disposal is idempotent and queued native events cannot restart session checks', async () => {
    const { api, session, events, handle, emit } = harness();
    const lifecycle = registerSessionLifecycle(session, events);
    await lifecycle.ready;
    const first = lifecycle.dispose();
    expect(lifecycle.dispose()).toBe(first);
    expect(lifecycle.status.value).toBe('disposed');
    emit(true);
    await first;
    emit(false);
    emit(true);
    await flushPromises();
    expect(handle.remove).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  test('removes a handle that arrives after disposal without accepting intervening callbacks', async () => {
    const { api, session, events, handle } = harness();
    const registration = Promise.withResolvers<PluginListenerHandle>();
    let callback: StateChangeListener | undefined;
    events.addListener.mockImplementationOnce((_name, listener) => {
      callback = listener;
      return registration.promise;
    });
    const lifecycle = registerSessionLifecycle(session, events);
    const disposal = lifecycle.dispose();
    await flushPromises();
    callback?.({ isActive: true });
    registration.resolve(handle);
    await Promise.all([lifecycle.ready, disposal]);
    expect(handle.remove).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  test('waits for asynchronous native handle removal before disposal completes', async () => {
    const { session, events, handle } = harness();
    const removal = Promise.withResolvers<void>();
    handle.remove.mockReturnValueOnce(removal.promise);
    const lifecycle = registerSessionLifecycle(session, events);
    await lifecycle.ready;
    let disposed = false;
    const disposal = lifecycle.dispose().then(() => {
      disposed = true;
    });
    await flushPromises();
    expect(handle.remove).toHaveBeenCalledTimes(1);
    expect(disposed).toBe(false);
    removal.resolve();
    await disposal;
    expect(disposed).toBe(true);
  });

  test.each(['reject', 'throw'] as const)(
    'surfaces listener registration %s instead of claiming readiness',
    async (failure) => {
      const { api, session, events, handle } = harness();
      const error = new Error('Synthetic native registration failure');
      if (failure === 'reject') events.addListener.mockRejectedValueOnce(error);
      else
        events.addListener.mockImplementationOnce(() => {
          throw error;
        });
      const lifecycle = registerSessionLifecycle(session, events);
      await expect(lifecycle.ready).rejects.toBe(error);
      expect(lifecycle.status.value).toBe('failed');
      await expect(lifecycle.dispose()).rejects.toBe(error);
      expect(handle.remove).not.toHaveBeenCalled();
      expect(api.getCurrentUser).not.toHaveBeenCalled();
    },
  );

  test('surfaces removal failure while still suppressing future callbacks', async () => {
    const { api, session, events, handle, emit } = harness();
    const error = new Error('Synthetic native removal failure');
    handle.remove.mockRejectedValueOnce(error);
    const lifecycle = registerSessionLifecycle(session, events);
    await lifecycle.ready;
    await expect(lifecycle.dispose()).rejects.toBe(error);
    expect(lifecycle.status.value).toBe('failed');
    emit(true);
    await flushPromises();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    expect(handle.remove).toHaveBeenCalledTimes(1);
  });
});
