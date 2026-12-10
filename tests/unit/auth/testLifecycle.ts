import { readonly, ref } from 'vue';

import type { SessionLifecycle, SessionLifecycleStatus } from '@/app/sessionLifecycle';

export function testLifecycle(initial: SessionLifecycleStatus = 'ready'): {
  lifecycle: SessionLifecycle;
  setStatus: (status: SessionLifecycleStatus) => void;
} {
  const status = ref<SessionLifecycleStatus>(initial);
  return {
    lifecycle: { status: readonly(status), ready: Promise.resolve(), dispose: async () => undefined },
    setStatus: (value): void => {
      status.value = value;
    },
  };
}
