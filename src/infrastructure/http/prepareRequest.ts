import type { HttpRequestOptions } from './HttpRequestOptions';
import type { ApiConfig } from './apiConfig';
import { buildApiUrl } from './buildApiUrl';

export function prepareRequest(
  config: ApiConfig,
  path: string,
  options: HttpRequestOptions = {},
): { url: URL; init: RequestInit } {
  const url = buildApiUrl(config, path, options.query);
  const method = options.method ?? 'GET';
  const headers = new Headers(options.headers);

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  let body: string | undefined;

  if (options.json !== undefined) {
    if (method === 'GET' || method === 'HEAD') {
      throw new Error('GET and HEAD requests cannot contain a JSON body.');
    }

    body = JSON.stringify(options.json);

    if (body === undefined) {
      throw new Error('The request body cannot be serialized as JSON.');
    }

    headers.set('Content-Type', 'application/json');
  }

  return {
    url,
    init: {
      method,
      headers,
      body,
      signal: options.signal,
      credentials: 'omit',
      redirect: 'error',
    },
  };
}
