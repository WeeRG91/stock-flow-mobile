export type ApiFailure =
  | {
      readonly kind: 'http';
      readonly status: number;
      readonly validationErrors?: Readonly<Record<string, readonly string[]>>;
      readonly traceId?: string;
    }
  | { readonly kind: 'network' }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'invalid-response' };

function getMessage(failure: ApiFailure): string {
  switch (failure.kind) {
    case 'http':
      switch (failure.status) {
        case 400:
          return 'The request could not be accepted.';
        case 401:
          return 'Authentication is required.';
        case 403:
          return 'You do not have permission to perform this operation.';
        case 404:
          return 'The requested resource was not found.';
        case 409:
          return 'The operation conflicts with the current state. Refresh before trying again.';
        case 429:
          return 'Too many requests. Please try again later.';
        default:
          return 'The server could not complete the request.';
      }

    case 'network':
      return 'Unable to reach the server.';
    case 'timeout':
      return 'The request timed out. Its outcome may be unknown.';
    case 'cancelled':
      return 'The request was cancelled.';
    case 'invalid-response':
      return 'The server returned an unexpected response.';
  }
}

export class ApiError extends Error {
  readonly failure: ApiFailure;

  constructor(failure: ApiFailure) {
    super(getMessage(failure));
    this.name = 'ApiError';
    this.failure = failure;
  }
}
