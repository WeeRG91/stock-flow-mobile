import type { ApiConfig } from './apiConfig';

export type ApiQuery = Readonly<Record<string, string | number | boolean | null | undefined>>;

export function buildApiUrl(config: ApiConfig, path: string, query: ApiQuery = {}): URL {
  if (!path.startsWith('/api/') || path.includes('\\') || path.includes('?') || path.includes('#')) {
    throw new Error('Endpoint path must start with /api/ and contain no backslash, query or fragment.');
  }

  const url = new URL(path, config.baseUrl);

  if (url.origin !== config.baseUrl || !url.pathname.startsWith('/api/')) {
    throw new Error('Endpoint must remain within the configured API origin and path.');
  }

  for (const [name, value] of Object.entries(query)) {
    if (value === null || value === undefined) {
      continue;
    }

    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error('Query numbers must be finite.');
    }

    url.searchParams.set(name, String(value));
  }

  return url;
}
