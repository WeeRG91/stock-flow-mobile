import { inject, type InjectionKey } from 'vue';

import type { AuthSession } from './session';

export const authSessionKey: InjectionKey<AuthSession> = Symbol('AuthSession');

export function useAuthSession(): AuthSession {
  const session = inject(authSessionKey);

  if (!session) {
    throw new Error('AuthSession has not been provided.');
  }

  return session;
}
