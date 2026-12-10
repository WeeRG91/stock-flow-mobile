import { flushPromises } from '@vue/test-utils';
import type { Mocked } from 'vitest';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Router } from 'vue-router';
import { createMemoryHistory, createRouter } from 'vue-router';

import { installSessionNavigation } from '@/app/router/sessionNavigation';
import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import type { AuthSession } from '@/features/auth/session';
import { createAuthSession } from '@/features/auth/session';
import { ApiError } from '@/infrastructure/http/ApiError';

const cleanup: (() => void)[] = [];
afterEach(() => {
  cleanup
    .splice(0)
    .reverse()
    .forEach((stop) => stop());
});

const user: CurrentUser = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: [],
  capabilities: [],
};

function harness(): { api: Mocked<AuthApi>; session: AuthSession; router: Router; stop: () => void } {
  const api: Mocked<AuthApi> = { signIn: vi.fn(), signOut: vi.fn(), getCurrentUser: vi.fn() };
  const session = createAuthSession(api, { isPending: () => false, markPending: vi.fn(), clear: vi.fn() });
  const Page = { render: (): null => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', redirect: '/tabs/home' },
      { path: '/home', redirect: '/tabs/home' },
      { path: '/login', name: 'Login', component: Page },
      {
        path: '/tabs',
        component: Page,
        meta: { requiresAuth: true },
        children: [
          { path: '', redirect: '/tabs/home' },
          { path: 'home', name: 'Home', component: Page },
          { path: 'products', name: 'Products', component: Page },
          { path: 'inventory', name: 'Inventory', component: Page },
          { path: 'more', name: 'More', component: Page },
        ],
      },
    ],
  });
  const stop = installSessionNavigation(router, session);
  cleanup.push(stop);
  return { api, session, router, stop };
}

function nextNavigation(router: Router): Promise<void> {
  return new Promise<void>((resolve) => {
    const stop = router.afterEach(() => {
      stop();
      resolve();
    });
    cleanup.push(stop);
  });
}

describe('session navigation policy', () => {
  test.each(['/', '/home', '/tabs', '/tabs/home', '/tabs/products', '/tabs/inventory', '/tabs/more'])(
    'redirects an anonymous visitor from %s to login using parent route protection',
    async (path) => {
      const { api, router, session } = harness();
      api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
      await router.push(path);
      expect(router.currentRoute.value.name).toBe('Login');
      expect(session.state.value.status).toBe('unauthenticated');
      expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    },
  );

  test('waits for shared startup verification before committing a protected destination', async () => {
    const { api, router, session } = harness();
    const response = Promise.withResolvers<CurrentUser>();
    const requested = Promise.withResolvers<void>();
    api.getCurrentUser.mockImplementationOnce(() => {
      requested.resolve();
      return response.promise;
    });
    const navigation = router.push('/tabs/more');
    await requested.promise;
    expect(router.currentRoute.value.name).toBeUndefined();
    expect(session.state.value.status).toBe('checking');
    response.resolve(user);
    await navigation;
    expect(router.currentRoute.value.name).toBe('More');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('allows authenticated tab navigation without imposing Task11 role or capability requirements', async () => {
    const { api, router } = harness();
    api.getCurrentUser.mockResolvedValueOnce(user);
    for (const name of ['home', 'products', 'inventory', 'more']) {
      await router.push(`/tabs/${name}`);
      expect(router.currentRoute.value.path).toBe(`/tabs/${name}`);
    }
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('redirects an already verified user away from a new login navigation', async () => {
    const { api, router } = harness();
    api.getCurrentUser.mockResolvedValueOnce(user);
    await router.push('/login');
    expect(router.currentRoute.value.name).toBe('Home');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('preserves verified login confirmation until the user chooses Continue to Home', async () => {
    const { api, router, session } = harness();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    api.signIn.mockResolvedValueOnce(user);
    await router.push('/login');
    await session.signIn({ email: user.email, password: 'synthetic password' });
    await flushPromises();
    expect(session.state.value.status).toBe('authenticated');
    expect(router.currentRoute.value.name).toBe('Login');
    await router.push('/tabs/home');
    expect(router.currentRoute.value.name).toBe('Home');
  });

  test.each([
    new ApiError({ kind: 'network' }),
    new ApiError({ kind: 'timeout' }),
    new ApiError({ kind: 'http', status: 403 }),
    new ApiError({ kind: 'invalid-response' }),
  ])('does not allow protected navigation when startup validity is unknown: $message', async (error) => {
    const { api, router, session } = harness();
    api.getCurrentUser.mockRejectedValueOnce(error);
    await router.push('/tabs/products');
    expect(router.currentRoute.value.name).toBe('Login');
    expect(session.state.value.status).toBe('unavailable');
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('moves a recovered verified session from the login location to Home', async () => {
    const { api, router, session } = harness();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'network' })).mockResolvedValueOnce(user);
    await router.push('/tabs/products');
    expect(router.currentRoute.value.name).toBe('Login');
    const recovered = nextNavigation(router);
    await session.revalidate();
    await recovered;
    expect(router.currentRoute.value.name).toBe('Home');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
  });

  test('redirects confirmed logout once and blocks a later protected-history navigation', async () => {
    const { api, router, session } = harness();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockResolvedValueOnce(undefined);
    await router.push('/tabs/more');
    const replace = vi.spyOn(router, 'replace');
    const redirected = nextNavigation(router);
    const first = session.signOut();
    const second = session.signOut();
    await Promise.all([first, second]);
    await redirected;
    expect(router.currentRoute.value.name).toBe('Login');
    expect(replace).toHaveBeenCalledTimes(1);
    await router.push('/tabs/products');
    expect(router.currentRoute.value.name).toBe('Login');
  });

  test('redirects after confirmed session rejection without invoking remote logout', async () => {
    const { api, router, session } = harness();
    api.getCurrentUser.mockResolvedValueOnce(user).mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    await router.push('/tabs/inventory');
    const redirected = nextNavigation(router);
    await session.revalidate();
    await redirected;
    expect(router.currentRoute.value.name).toBe('Login');
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('keeps unconfirmed logout blocked even if another tab URL is requested', async () => {
    const { api, router, session } = harness();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    await router.push('/tabs/more');
    await session.signOut();
    await router.push('/tabs/products');
    expect(router.currentRoute.value.name).toBe('Login');
    expect(session.state.value.status).toBe('logout-pending');
    await session.revalidate();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('cleanup removes the navigation guard', async () => {
    const { api, router, stop } = harness();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    await router.push('/login');
    stop();
    await router.push('/tabs/products');
    expect(router.currentRoute.value.name).toBe('Products');
  });

  test('cleanup stops session-triggered navigation after the application is disposed', async () => {
    const { api, router, session, stop } = harness();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockResolvedValueOnce(undefined);
    await router.push('/tabs/more');
    stop();
    await session.signOut();
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('More');
  });
});
