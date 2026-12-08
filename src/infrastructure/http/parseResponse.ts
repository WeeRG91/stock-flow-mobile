import { ApiError } from './ApiError';
import type { HttpMethod } from './HttpRequestOptions';
import { parseProblemDetails } from './parseProblemDetails';

export async function parseResponse(response: Response, method: HttpMethod): Promise<unknown> {
  if (response.ok && (response.status === 204 || method === 'HEAD')) {
    return undefined;
  }

  const text = await response.text();

  if (!response.ok) {
    let metadata = {};

    try {
      const problem: unknown = JSON.parse(text);
      metadata = parseProblemDetails(problem);
    } catch {
      // Non-JSON error bodies still retain their HTTP status.
    }

    throw new ApiError({
      kind: 'http',
      status: response.status,
      ...metadata,
    });
  }

  const contentType = response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase();

  const isJson =
    contentType === 'application/json' ||
    (contentType?.startsWith('application/') === true && contentType.endsWith('+json'));

  if (!isJson || text.trim() === '') {
    throw new ApiError({ kind: 'invalid-response' });
  }

  try {
    const value: unknown = JSON.parse(text);
    return value;
  } catch {
    throw new ApiError({ kind: 'invalid-response' });
  }
}
