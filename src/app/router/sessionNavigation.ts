import { watch } from 'vue';
import type { Router } from 'vue-router';

import type { AuthSession } from '@/features/auth/session';

export function installSessionNavigation(router: Router, session: AuthSession): () => void {
  const removeGuard = router.beforeEach(async (to) => {
    await session.initialize();

    const authenticated = session.state.value.status === 'authenticated';

    const requiresAuth = to.matched.some((record) => record.meta.requiresAuth === true);

    if (requiresAuth && !authenticated) {
      return { name: 'Login', replace: true };
    }

    if (to.name === 'Login' && authenticated) {
      return { name: 'Home', replace: true };
    }

    return true;
  });

  const stopWatching = watch(
    () => session.state.value.status,
    (status, previous): void => {
      const current = router.currentRoute.value;
      const requiresAuth = current.matched.some((record) => record.meta.requiresAuth === true);

      if (status === 'unauthenticated' && requiresAuth) {
        void router.replace({ name: 'Login' });
        return;
      }

      if (status === 'authenticated' && previous === 'checking' && current.name === 'Login') {
        void router.replace({ name: 'Home' });
      }
    },
    { flush: 'post' },
  );

  return (): void => {
    removeGuard();
    stopWatching();
  };
}
