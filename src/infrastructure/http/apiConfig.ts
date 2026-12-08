export interface ApiConfig {
  readonly baseUrl: string;
}

export function createApiConfig(value: unknown): ApiConfig {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('API base URL is required.');
  }

  const input = value.trim();

  if (!input.startsWith('https://')) {
    throw new Error('API base URL must use HTTPS.');
  }

  let url: URL;

  try {
    url = new URL(input);
  } catch {
    throw new Error('API base URL is invalid.');
  }

  if (url.username !== '' || url.password !== '' || url.pathname !== '/' || url.search !== '' || url.hash !== '') {
    throw new Error('API base URL must contain only an HTTPS origin, without credentials, a path, query or fragment.');
  }

  return {
    baseUrl: url.origin,
  };
}
