import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { createApiConfig } from '@/infrastructure/http/apiConfig';
import { createHttpClient } from '@/infrastructure/http/createHttpClient';

const config = createApiConfig('https://localhost:7167');

function pendingFetch(): ReturnType<typeof vi.fn<typeof fetch>> {
  return vi.fn<typeof fetch>(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) throw new Error('Expected request signal.');
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      }),
  );
}

describe('createHttpClient', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test('executes a prepared request and parses JSON', async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('{"items":[]}', {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const client = createHttpClient(config, transport);
    await expect(client.request('/api/inventory', { query: { pageNumber: 2 } })).resolves.toEqual({ items: [] });
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, init] = transport.mock.calls[0]!;
    expect(String(url)).toBe('https://localhost:7167/api/inventory?pageNumber=2');
    expect(init).toMatchObject({ method: 'GET', credentials: 'omit', redirect: 'error' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('returns undefined for a successful no-content response', async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    await expect(
      createHttpClient(config, transport).request('/api/synthetic', { method: 'DELETE' }),
    ).resolves.toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('preserves actual HTTP failures and safe problem metadata', async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('{"traceId":"synthetic-trace"}', { status: 401 }));
    await expect(createHttpClient(config, transport).request('/api/auth/me')).rejects.toMatchObject({
      failure: { kind: 'http', status: 401, traceId: 'synthetic-trace' },
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  test('preserves malformed successful response classification', async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('broken', { headers: { 'Content-Type': 'application/json' } }));
    await expect(createHttpClient(config, transport).request('/api/synthetic')).rejects.toMatchObject({
      failure: { kind: 'invalid-response' },
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  test('normalizes a transport failure and never retries a write', async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Synthetic internal network detail'));
    const result = await createHttpClient(config, transport)
      .request('/api/synthetic', { method: 'POST', json: { quantity: 5 } })
      .catch((error: unknown) => error);
    expect(result).toMatchObject({ failure: { kind: 'network' }, message: 'Unable to reach the server.' });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('does not execute Fetch for an already-aborted caller', async () => {
    const caller = new AbortController();
    caller.abort();
    const transport = vi.fn<typeof fetch>();
    await expect(
      createHttpClient(config, transport).request('/api/auth/me', { signal: caller.signal }),
    ).rejects.toMatchObject({ failure: { kind: 'cancelled' } });
    expect(transport).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('forwards caller cancellation and removes its listener', async () => {
    const caller = new AbortController();
    const add = vi.spyOn(caller.signal, 'addEventListener');
    const remove = vi.spyOn(caller.signal, 'removeEventListener');
    const transport = pendingFetch();
    const result = createHttpClient(config, transport)
      .request('/api/auth/me', { signal: caller.signal })
      .catch((error: unknown) => error);
    caller.abort();
    expect(await result).toMatchObject({ failure: { kind: 'cancelled' } });
    expect(transport.mock.calls[0]![1]?.signal?.aborted).toBe(true);
    expect(remove).toHaveBeenCalledWith('abort', add.mock.calls[0]![1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('times out at the configured deadline and cleans up listener and timer', async () => {
    const caller = new AbortController();
    const remove = vi.spyOn(caller.signal, 'removeEventListener');
    const transport = pendingFetch();
    const result = createHttpClient(config, transport)
      .request('/api/auth/me', { timeoutMs: 200, signal: caller.signal })
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(199);
    expect(transport.mock.calls[0]![1]?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toMatchObject({ failure: { kind: 'timeout' } });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('uses the default fifteen-second deadline', async () => {
    const transport = pendingFetch();
    const result = createHttpClient(config, transport)
      .request('/api/auth/me')
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(14_999);
    expect(transport.mock.calls[0]![1]?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toMatchObject({ failure: { kind: 'timeout' } });
  });

  test('includes response body reading in the timeout', async () => {
    const transport = vi.fn<typeof fetch>(async (_input, init) => {
      const response = new Response(null, { headers: { 'Content-Type': 'application/json' } });
      vi.spyOn(response, 'text').mockImplementation(
        () =>
          new Promise<string>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), {
              once: true,
            });
          }),
      );
      return response;
    });
    const result = createHttpClient(config, transport)
      .request('/api/synthetic', { timeoutMs: 100 })
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(100);
    expect(await result).toMatchObject({ failure: { kind: 'timeout' } });
    expect(vi.getTimerCount()).toBe(0);
  });

  test('keeps the first abort reason when the caller cancels after timeout', async () => {
    const caller = new AbortController();
    const result = createHttpClient(config, pendingFetch())
      .request('/api/auth/me', { timeoutMs: 100, signal: caller.signal })
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(100);
    caller.abort();
    expect(await result).toMatchObject({ failure: { kind: 'timeout' } });
  });

  test('cleans up caller listener after success', async () => {
    const caller = new AbortController();
    const remove = vi.spyOn(caller.signal, 'removeEventListener');
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('{}', { headers: { 'Content-Type': 'application/json' } }));
    await createHttpClient(config, transport).request('/api/synthetic', { signal: caller.signal });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    caller.abort();
    expect(transport.mock.calls[0]![1]?.signal?.aborted).toBe(false);
  });

  test.each([0, -1, 0.5, NaN, Infinity, 2_147_483_648])(
    'rejects unsupported timeout %s before Fetch',
    async (timeoutMs) => {
      const transport = vi.fn<typeof fetch>();
      await expect(createHttpClient(config, transport).request('/api/auth/me', { timeoutMs })).rejects.toThrow(
        'Request timeout must be a positive supported integer.',
      );
      expect(transport).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  test('rejects request construction errors without calling Fetch', async () => {
    const transport = vi.fn<typeof fetch>();
    await expect(
      createHttpClient(config, transport).request('https://other.example.invalid/api/auth/me'),
    ).rejects.toThrow('Endpoint path must start');
    expect(transport).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
