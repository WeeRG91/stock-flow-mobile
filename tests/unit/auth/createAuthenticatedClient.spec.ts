import type { Mocked } from 'vitest';
import { describe, expect, test, vi } from 'vitest';

import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import { createAuthenticatedClient } from '@/features/auth/createAuthenticatedClient';
import { createAuthSession } from '@/features/auth/session';
import { ApiError } from '@/infrastructure/http/ApiError';
import type { HttpClient } from '@/infrastructure/http/createHttpClient';

const user: CurrentUser = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: [],
  capabilities: [],
};

function harness(): {
  api: Mocked<AuthApi>;
  transport: Mocked<HttpClient>;
  session: ReturnType<typeof createAuthSession>;
  client: HttpClient;
} {
  const api: Mocked<AuthApi> = {
    getCurrentUser: vi.fn().mockResolvedValue(user),
    signIn: vi.fn().mockResolvedValue(user),
    signOut: vi.fn().mockResolvedValue(undefined),
  };
  const session = createAuthSession(api, { isPending: () => false, markPending: vi.fn(), clear: vi.fn() });
  const transport: Mocked<HttpClient> = { request: vi.fn() };
  return { api, transport, session, client: createAuthenticatedClient(transport, session) };
}

async function expectCancelled(pending: Promise<unknown>): Promise<void> {
  await expect(pending).rejects.toMatchObject({ failure: { kind: 'cancelled' } });
}

describe('authenticated HTTP adapter', () => {
  test('blocks requests before verification without touching the transport', async () => {
    const { client, transport } = harness();
    await expectCancelled(client.request('/api/products'));
    expect(transport.request).not.toHaveBeenCalled();
  });

  test('preserves request options and response while composing a separate cancellation signal', async () => {
    const { client, transport, session } = harness();
    await session.initialize();
    const caller = new AbortController();
    const context = session.captureAuthenticatedContext()!;
    const result = { synthetic: true };
    transport.request.mockResolvedValue(result);
    const options = {
      method: 'POST' as const,
      json: { value: 1 },
      headers: { Accept: 'application/json' },
      timeoutMs: 2000,
      signal: caller.signal,
    };
    expect(await client.request('/api/example', options)).toBe(result);
    expect(transport.request).toHaveBeenCalledTimes(1);
    expect(transport.request).toHaveBeenCalledWith('/api/example', { ...options, signal: expect.any(AbortSignal) });
    const sent = transport.request.mock.calls[0]![1]!.signal!;
    expect(sent).not.toBe(caller.signal);
    expect(sent).not.toBe(context);
    expect(caller.signal.aborted).toBe(false);
    expect(context.aborted).toBe(false);
  });

  test('rejects an already cancelled caller without sending', async () => {
    const { client, transport, session } = harness();
    await session.initialize();
    const caller = new AbortController();
    caller.abort();
    await expectCancelled(client.request('/api/products', { signal: caller.signal }));
    expect(transport.request).not.toHaveBeenCalled();
    expect(session.user.value).toEqual(user);
  });

  test('caller cancellation drops even an uncooperative successful response without ending the session', async () => {
    const { client, transport, session } = harness();
    await session.initialize();
    const response = Promise.withResolvers<unknown>();
    transport.request.mockReturnValue(response.promise);
    const caller = new AbortController();
    const pending = client.request('/api/products', { signal: caller.signal });
    caller.abort();
    expect(transport.request.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    response.resolve({ stale: true });
    await expectCancelled(pending);
    expect(session.user.value).toEqual(user);
  });

  test.each(['success', '401'] as const)('logout discards a late %s result', async (outcome) => {
    const { client, transport, session } = harness();
    await session.initialize();
    const response = Promise.withResolvers<unknown>();
    transport.request.mockReturnValue(response.promise);
    const pending = client.request('/api/products');
    await session.signOut();
    if (outcome === 'success') response.resolve({ stale: true });
    else response.reject(new ApiError({ kind: 'http', status: 401 }));
    await expectCancelled(pending);
    expect(session.state.value.status).toBe('unauthenticated');
  });

  test('a current 401 invalidates once and cancels other concurrent requests without retry', async () => {
    const { client, transport, session, api } = harness();
    await session.initialize();
    const first = Promise.withResolvers<unknown>();
    const second = Promise.withResolvers<unknown>();
    transport.request.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const one = client.request('/api/one');
    const two = client.request('/api/two');
    const error = new ApiError({ kind: 'http', status: 401 });
    first.reject(error);
    await expect(one).rejects.toBe(error);
    expect(session.state.value.status).toBe('unauthenticated');
    expect(transport.request.mock.calls[1]![1]!.signal!.aborted).toBe(true);
    second.reject(new ApiError({ kind: 'http', status: 401 }));
    await expectCancelled(two);
    expect(transport.request).toHaveBeenCalledTimes(2);
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('a stale 401 cannot invalidate a new login for the same identity', async () => {
    const { client, transport, session } = harness();
    await session.initialize();
    const response = Promise.withResolvers<unknown>();
    transport.request.mockReturnValueOnce(response.promise);
    const pending = client.request('/api/products');
    await session.signOut();
    await session.signIn({ email: user.email, password: 'synthetic password' });
    const current = session.captureAuthenticatedContext();
    response.reject(new ApiError({ kind: 'http', status: 401 }));
    await expectCancelled(pending);
    expect(session.user.value).toEqual(user);
    expect(session.captureAuthenticatedContext()).toBe(current);
  });

  test.each([
    new ApiError({ kind: 'http', status: 403 }),
    new ApiError({ kind: 'http', status: 500 }),
    new ApiError({ kind: 'network' }),
    new ApiError({ kind: 'timeout' }),
    new ApiError({ kind: 'invalid-response' }),
    new Error('Synthetic transport exception'),
  ])('preserves non-401 errors without clearing verified identity: %s', async (error) => {
    const { client, transport, session } = harness();
    await session.initialize();
    const context = session.captureAuthenticatedContext();
    transport.request.mockRejectedValueOnce(error);
    await expect(client.request('/api/products')).rejects.toBe(error);
    expect(session.user.value).toEqual(user);
    expect(session.captureAuthenticatedContext()).toBe(context);
    expect(transport.request).toHaveBeenCalledTimes(1);
  });

  test.each(['success', 'failure'] as const)('removes both abort listeners after %s', async (outcome) => {
    const { client, transport, session } = harness();
    await session.initialize();
    const context = session.captureAuthenticatedContext()!;
    const caller = new AbortController();
    const removeContext = vi.spyOn(context, 'removeEventListener');
    const removeCaller = vi.spyOn(caller.signal, 'removeEventListener');
    if (outcome === 'success') transport.request.mockResolvedValueOnce(undefined);
    else transport.request.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    await client.request('/api/products', { signal: caller.signal }).catch(() => undefined);
    expect(removeContext).toHaveBeenCalledWith('abort', expect.any(Function));
    expect(removeCaller).toHaveBeenCalledWith('abort', expect.any(Function));
    const sent = transport.request.mock.calls[0]![1]!.signal!;
    caller.abort();
    expect(sent.aborted).toBe(false);
  });
});
