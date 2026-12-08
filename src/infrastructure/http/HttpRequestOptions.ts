import type { ApiQuery } from './buildApiUrl';

export type HttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type HttpRequestOptions = Pick<RequestInit, 'headers' | 'signal'> & {
  readonly method?: HttpMethod;
  readonly query?: ApiQuery;
  readonly json?: unknown;
  readonly timeoutMs?: number;
};
