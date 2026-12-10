import type { StateChangeListener } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import type { InjectionKey, Ref } from 'vue';
import { readonly, ref } from 'vue';

import type { AuthSession } from '@/features/auth/session';

export type SessionLifecycleStatus = 'starting' | 'ready' | 'failed' | 'disposed';

export interface AppStateEvents {
  addListener: (eventName: 'appStateChange', listener: StateChangeListener) => Promise<PluginListenerHandle>;
}

export interface SessionLifecycle {
  readonly ready: Promise<void>;
  dispose: () => Promise<void>;
  readonly status: Readonly<Ref<SessionLifecycleStatus>>;
}

export const sessionLifecycleKey: InjectionKey<SessionLifecycle> = Symbol('SessionLifecycle');

export function registerSessionLifecycle(session: AuthSession, events: AppStateEvents): SessionLifecycle {
  const status = ref<SessionLifecycleStatus>('starting');
  let lastActive: boolean | undefined;
  let removal: Promise<void> | undefined;
  let disposal: Promise<void> | undefined;

  const registration = Promise.resolve().then(() =>
    events.addListener('appStateChange', ({ isActive }) => {
      if (status.value === 'disposed' || status.value === 'failed' || isActive === lastActive) {
        return;
      }

      lastActive = isActive;

      if (isActive) {
        void session.revalidate();
      }
    }),
  );

  function remove(handle: PluginListenerHandle): Promise<void> {
    removal ??= Promise.resolve().then(() => handle.remove());
    return removal;
  }

  const ready = registration
    .then(async (handle) => {
      if (status.value === 'disposed') {
        await remove(handle);
        return;
      }

      status.value = 'ready';
    })
    .catch((error: unknown) => {
      if (status.value !== 'disposed') {
        status.value = 'failed';
      }

      throw error;
    });

  function dispose(): Promise<void> {
    status.value = 'disposed';

    disposal ??= registration.then(remove).catch((error: unknown) => {
      status.value = 'failed';
      throw error;
    });

    return disposal;
  }

  return {
    status: readonly(status),
    ready,
    dispose,
  };
}
