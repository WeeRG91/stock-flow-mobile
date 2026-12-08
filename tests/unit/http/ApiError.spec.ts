import { describe, expect, test } from 'vitest';

import { ApiError } from '@/infrastructure/http/ApiError';
import type { ApiFailure } from '@/infrastructure/http/ApiError';

describe('ApiError', () => {
  test.each([
    [400, 'The request could not be accepted.'],
    [401, 'Authentication is required.'],
    [403, 'You do not have permission to perform this operation.'],
    [404, 'The requested resource was not found.'],
    [409, 'The operation conflicts with the current state. Refresh before trying again.'],
    [429, 'Too many requests. Please try again later.'],
    [500, 'The server could not complete the request.'],
    [502, 'The server could not complete the request.'],
  ])('provides a safe message for HTTP %i', (status, message) => {
    const error = new ApiError({ kind: 'http', status });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ApiError');
    expect(error.message).toBe(message);
    expect(error.failure).toEqual({ kind: 'http', status });
  });

  test.each([
    ['network', 'Unable to reach the server.'],
    ['timeout', 'The request timed out. Its outcome may be unknown.'],
    ['cancelled', 'The request was cancelled.'],
    ['invalid-response', 'The server returned an unexpected response.'],
  ] as const)('distinguishes %s failures', (kind, message) => {
    const error = new ApiError({ kind });
    expect(error.failure).toEqual({ kind });
    expect(error.message).toBe(message);
  });

  test('preserves HTTP field errors and correlation without using them as its message', () => {
    const failure: ApiFailure = {
      kind: 'http',
      status: 400,
      validationErrors: { Quantity: ['Synthetic field feedback.'] },
      traceId: 'synthetic-trace',
    };
    const error = new ApiError(failure);
    expect(error.failure).toEqual(failure);
    expect(error.message).not.toContain('Synthetic field feedback.');
    expect(error.message).not.toContain('synthetic-trace');
  });
});
