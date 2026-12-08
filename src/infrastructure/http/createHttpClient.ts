import { ApiError } from './ApiError';
import type { HttpRequestOptions } from './HttpRequestOptions';
import type { ApiConfig } from './apiConfig';
import { parseResponse } from './parseResponse';
import { prepareRequest } from './prepareRequest';

export interface HttpClient {
  request: (path: string, options?: HttpRequestOptions) => Promise<unknown>;
}

export function createHttpClient(
  config: ApiConfig,
  fetchImplementation: typeof fetch = globalThis.fetch.bind(globalThis),
): HttpClient {
  async function request(path: string, options: HttpRequestOptions = {}): Promise<unknown> {
    const { url, init } = prepareRequest(config, path, options);
    const timeoutMs = options.timeoutMs ?? 15_000;

    if (!Number.isInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
      throw new Error('Request timeout must be a positive supported integer.');
    }

    if (options.signal?.aborted) {
      throw new ApiError({ kind: 'cancelled' });
    }

    const controller = new AbortController();
    let abortKind: 'cancelled' | 'timeout' | undefined;

    function abort(kind: 'cancelled' | 'timeout'): void {
      if (!controller.signal.aborted) {
        abortKind = kind;
        controller.abort();
      }
    }

    const onCallerAbort = () => abort('cancelled');

    options.signal?.addEventListener('abort', onCallerAbort, {
      once: true,
    });

    const timer = setTimeout(() => abort('timeout'), timeoutMs);

    try {
      const response = await fetchImplementation(url, {
        ...init,
        signal: controller.signal,
      });

      const result = await parseResponse(response, options.method ?? 'GET');

      if (abortKind !== undefined) {
        throw new ApiError({ kind: abortKind });
      }

      return result;
    } catch (error: unknown) {
      if (abortKind !== undefined) {
        throw new ApiError({ kind: abortKind });
      }

      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError({ kind: 'network' });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onCallerAbort);
    }
  }

  return { request };
}
