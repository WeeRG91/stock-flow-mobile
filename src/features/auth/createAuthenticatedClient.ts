import type { AuthSession } from './session';

import { ApiError } from '@/infrastructure/http/ApiError';
import type { HttpRequestOptions } from '@/infrastructure/http/HttpRequestOptions';
import type { HttpClient } from '@/infrastructure/http/createHttpClient';

export function createAuthenticatedClient(client: HttpClient, session: AuthSession): HttpClient {
  async function request(path: string, options: HttpRequestOptions = {}): Promise<unknown> {
    const context = session.captureAuthenticatedContext();

    if (!context) {
      throw new ApiError({ kind: 'cancelled' });
    }

    const controller = new AbortController();
    const callerSignal = options.signal;

    function cancel(): void {
      controller.abort();
    }

    context.addEventListener('abort', cancel, { once: true });
    callerSignal?.addEventListener('abort', cancel, { once: true });

    try {
      if (context.aborted || callerSignal?.aborted) {
        cancel();
      }

      if (controller.signal.aborted) {
        throw new ApiError({ kind: 'cancelled' });
      }

      const response = await client.request(path, {
        ...options,
        signal: controller.signal,
      });

      if (controller.signal.aborted) {
        throw new ApiError({ kind: 'cancelled' });
      }

      return response;
    } catch (error: unknown) {
      if (controller.signal.aborted) {
        throw new ApiError({ kind: 'cancelled' });
      }

      if (error instanceof ApiError && error.failure.kind === 'http' && error.failure.status === 401) {
        session.handleUnauthorized(context);
      }

      throw error;
    } finally {
      context.removeEventListener('abort', cancel);
      callerSignal?.removeEventListener('abort', cancel);
    }
  }

  return { request };
}
