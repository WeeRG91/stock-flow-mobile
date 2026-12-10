import type { CurrentUser, LoginRequest } from './contracts';
import { parseAntiforgeryToken, parseCurrentUser, parseUserProfile } from './parseAuthResponse';

import { ApiError } from '@/infrastructure/http/ApiError';
import { apiClient } from '@/infrastructure/http/apiClient';
import type { HttpClient } from '@/infrastructure/http/createHttpClient';

export interface AuthApi {
  signIn: (credentials: LoginRequest, signal?: AbortSignal) => Promise<CurrentUser>;
  getCurrentUser: (signal?: AbortSignal) => Promise<CurrentUser>;
  signOut: (signal?: AbortSignal) => Promise<void>;
}

export function createAuthApi(client: HttpClient): AuthApi {
  async function signIn(credentials: LoginRequest, signal?: AbortSignal): Promise<CurrentUser> {
    const csrf = parseAntiforgeryToken(await client.request('/api/auth/csrf', { signal }));

    const profile = parseUserProfile(
      await client.request('/api/auth/login', {
        method: 'POST',
        headers: {
          [csrf.headerName]: csrf.requestToken,
        },
        json: {
          email: credentials.email.trim(),
          password: credentials.password,
        },
        signal,
      }),
    );

    const currentUser = parseCurrentUser(await client.request('/api/auth/me', { signal }));

    if (currentUser.id.toLowerCase() !== profile.id.toLowerCase()) {
      throw new ApiError({ kind: 'invalid-response' });
    }

    return currentUser;
  }

  async function getCurrentUser(signal?: AbortSignal): Promise<CurrentUser> {
    return parseCurrentUser(await client.request('/api/auth/me', { signal }));
  }

  async function signOut(signal?: AbortSignal): Promise<void> {
    const csrf = parseAntiforgeryToken(await client.request('/api/auth/csrf', { signal }));

    const response = await client.request('/api/auth/logout', {
      method: 'POST',
      headers: {
        [csrf.headerName]: csrf.requestToken,
      },
      signal,
    });

    if (response !== undefined) {
      throw new ApiError({ kind: 'invalid-response' });
    }
  }

  return { signIn, getCurrentUser, signOut };
}

export const authApi = createAuthApi(apiClient);
