import type { ComputedRef, Ref } from 'vue';
import { computed, readonly, shallowRef } from 'vue';

import type { AuthApi } from './api';
import type { CurrentUser, LoginRequest } from './contracts';
import type { LogoutIntent } from './logoutIntent';
import type { SessionState } from './sessionState';

import { ApiError } from '@/infrastructure/http/ApiError';

export interface AuthSession {
  readonly state: Readonly<Ref<SessionState>>;
  readonly user: ComputedRef<CurrentUser | null>;
  initialize: () => Promise<void>;
  revalidate: () => Promise<void>;
  signIn: (credentials: LoginRequest) => Promise<void>;
  signOut: () => Promise<void>;
  captureAuthenticatedContext: () => AbortSignal | null;
  handleUnauthorized: (context: AbortSignal) => void;
}

export function createAuthSession(api: AuthApi, logoutIntent: LogoutIntent): AuthSession {
  const state = shallowRef<SessionState>({
    status: 'uninitialized',
  });

  const user = computed(() => (state.value.status === 'authenticated' ? state.value.user : null));

  let initialization: Promise<void> | undefined;
  let validation: Promise<void> | undefined;
  let signingIn: Promise<void> | undefined;
  let signingOut: Promise<void> | undefined;

  let generation = 0;
  let activeCheck: AbortController | undefined;
  let protectedContext: AbortController | undefined;

  function advanceGeneration(): number {
    generation += 1;
    protectedContext?.abort();
    protectedContext = undefined;
    return generation;
  }

  function acceptUser(currentUser: CurrentUser): void {
    protectedContext = new AbortController();
    state.value = {
      status: 'authenticated',
      user: currentUser,
    };
  }

  function captureAuthenticatedContext(): AbortSignal | null {
    return state.value.status === 'authenticated' ? (protectedContext?.signal ?? null) : null;
  }

  function handleUnauthorized(context: AbortSignal): void {
    if (context.aborted || context !== protectedContext?.signal || state.value.status !== 'authenticated') {
      return;
    }

    advanceGeneration();
    activeCheck?.abort();
    activeCheck = undefined;
    validation = undefined;
    state.value = { status: 'unauthenticated' };
  }

  function isCurrentCheck(expectedGeneration: number, signal: AbortSignal): boolean {
    return generation === expectedGeneration && !signal.aborted;
  }

  async function checkSession(expectedGeneration: number, signal: AbortSignal): Promise<void> {
    if (!isCurrentCheck(expectedGeneration, signal)) {
      return;
    }

    state.value = { status: 'checking' };

    try {
      if (logoutIntent.isPending()) {
        state.value = {
          status: 'logout-pending',
          message: 'Remote sign-out has not been confirmed. Retry sign-out before continuing.',
        };
        return;
      }
    } catch {
      state.value = {
        status: 'unavailable',
        message: 'Session storage is unavailable. Please try again.',
      };
      return;
    }

    try {
      const currentUser = await api.getCurrentUser(signal);

      if (!isCurrentCheck(expectedGeneration, signal)) {
        return;
      }

      acceptUser(currentUser);
    } catch (error: unknown) {
      if (!isCurrentCheck(expectedGeneration, signal)) {
        return;
      }

      if (error instanceof ApiError && error.failure.kind === 'http' && error.failure.status === 401) {
        state.value = { status: 'unauthenticated' };
        return;
      }

      state.value = {
        status: 'unavailable',
        message: 'Unable to verify your session. Please try again.',
      };
    }
  }

  function revalidate(): Promise<void> {
    const status = state.value.status;

    if (status === 'logout-pending' || status === 'signing-out' || status === 'authenticating') {
      return Promise.resolve();
    }

    if (validation) {
      return validation;
    }

    const expectedGeneration = advanceGeneration();
    const controller = new AbortController();

    activeCheck?.abort();
    activeCheck = controller;

    const pending: Promise<void> = Promise.resolve()
      .then(() => checkSession(expectedGeneration, controller.signal))
      .finally(() => {
        if (validation === pending) {
          validation = undefined;
        }

        if (activeCheck === controller) {
          activeCheck = undefined;
        }
      });

    validation = pending;
    return pending;
  }

  function initialize(): Promise<void> {
    initialization ??= revalidate();
    return initialization;
  }

  async function completeSignIn(credentials: LoginRequest, expectedGeneration: number): Promise<void> {
    if (generation !== expectedGeneration) {
      return;
    }

    try {
      if (logoutIntent.isPending()) {
        state.value = {
          status: 'logout-pending',
          message: 'Remote sign-out has not been confirmed. Retry sign-out before continuing.',
        };
        return;
      }
    } catch {
      state.value = {
        status: 'unavailable',
        message: 'Session storage is unavailable. Please try again.',
      };
      return;
    }

    try {
      const currentUser = await api.signIn(credentials);

      if (generation !== expectedGeneration) {
        return;
      }

      acceptUser(currentUser);
    } catch (error: unknown) {
      if (generation !== expectedGeneration) {
        return;
      }

      const unauthorized = error instanceof ApiError && error.failure.kind === 'http' && error.failure.status === 401;

      state.value = unauthorized
        ? { status: 'unauthenticated' }
        : {
            status: 'unavailable',
            message: 'Sign-in could not be verified. Check your session before continuing.',
          };

      throw error;
    }
  }

  function signIn(credentials: LoginRequest): Promise<void> {
    if (signingOut || state.value.status === 'logout-pending') {
      return Promise.reject(new Error('Complete sign-out before signing in.'));
    }

    if (signingIn) {
      return signingIn;
    }

    if (state.value.status !== 'unauthenticated') {
      return Promise.reject(new Error('Sign-in requires an unauthenticated session.'));
    }

    const expectedGeneration = advanceGeneration();

    activeCheck?.abort();
    activeCheck = undefined;
    validation = undefined;

    const pending: Promise<void> = Promise.resolve()
      .then(() => completeSignIn(credentials, expectedGeneration))
      .finally(() => {
        if (signingIn === pending) {
          signingIn = undefined;
        }
      });

    signingIn = pending;
    state.value = { status: 'authenticating' };
    return pending;
  }

  async function completeSignOut(pendingSignIn: Promise<void> | undefined): Promise<void> {
    try {
      logoutIntent.markPending();
    } catch {
      state.value = {
        status: 'logout-pending',
        message: 'Unable to save sign-out status. Sign-out is not confirmed. Please retry.',
      };
      return;
    }

    await pendingSignIn?.catch(() => undefined);

    try {
      await api.signOut();
    } catch (error: unknown) {
      const alreadyUnauthenticated =
        error instanceof ApiError && error.failure.kind === 'http' && error.failure.status === 401;

      if (!alreadyUnauthenticated) {
        state.value = {
          status: 'logout-pending',
          message: 'Remote sign-out could not be confirmed. Please retry sign-out.',
        };
        return;
      }
    }

    try {
      logoutIntent.clear();
    } catch {
      state.value = {
        status: 'logout-pending',
        message: 'Unable to clear the pending sign-out status. Please retry.',
      };
      return;
    }

    state.value = { status: 'unauthenticated' };
  }

  function signOut(): Promise<void> {
    if (signingOut) {
      return signingOut;
    }

    if (state.value.status === 'unauthenticated' && !validation) {
      return Promise.resolve();
    }

    const pendingSignIn = signingIn;
    advanceGeneration();
    activeCheck?.abort();
    activeCheck = undefined;
    validation = undefined;

    const pending: Promise<void> = Promise.resolve()
      .then(() => completeSignOut(pendingSignIn))
      .finally(() => {
        if (signingOut === pending) {
          signingOut = undefined;
        }
      });

    signingOut = pending;
    state.value = { status: 'signing-out' };
    return pending;
  }

  return {
    state: readonly(state),
    user,
    initialize,
    revalidate,
    signIn,
    signOut,
    captureAuthenticatedContext,
    handleUnauthorized,
  };
}
