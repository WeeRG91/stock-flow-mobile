import type { VueWrapper } from '@vue/test-utils';
import { flushPromises, mount } from '@vue/test-utils';
import type { Mocked } from 'vitest';
import { describe, expect, test, vi } from 'vitest';
import { defineComponent, h, onUnmounted } from 'vue';

import { testLifecycle } from './testLifecycle';
import { createTestRouter } from './testRouter';

import App from '@/App.vue';
import { sessionLifecycleKey } from '@/app/sessionLifecycle';
import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import type { LogoutIntent } from '@/features/auth/logoutIntent';
import type { AuthSession } from '@/features/auth/session';
import { createAuthSession } from '@/features/auth/session';
import { authSessionKey, useAuthSession } from '@/features/auth/useAuthSession';
import { ApiError } from '@/infrastructure/http/ApiError';

const user: CurrentUser = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
  capabilities: ['CatalogRead'],
};

function dependencies(): { api: Mocked<AuthApi>; intent: Mocked<LogoutIntent> } {
  return {
    api: { signIn: vi.fn(), signOut: vi.fn(), getCurrentUser: vi.fn() },
    intent: { isPending: vi.fn(() => false), markPending: vi.fn(), clear: vi.fn() },
  };
}

function harness(
  session: AuthSession,
  lifecycle = testLifecycle().lifecycle,
): {
  wrapper: VueWrapper;
  unmounted: number[];
  mounted: () => number;
  router: ReturnType<typeof createTestRouter>;
} {
  let mounts = 0;
  const unmounted: number[] = [];
  // Substitute only the router boundary. Capture identity at mount to represent
  // retained page-local content; the real Ionic stack is verified in browser tests later.
  const Outlet = defineComponent({
    name: 'TestRoutedContent',
    setup() {
      const shared = useAuthSession();
      const identity = shared.user.value?.displayName ?? 'Guest page';
      const instance = ++mounts;
      onUnmounted(() => {
        unmounted.push(instance);
      });
      return () => h('section', { 'data-test': 'routed-content' }, identity);
    },
  });
  const router = createTestRouter();
  const wrapper = mount(App, {
    global: {
      plugins: [router],
      provide: { [authSessionKey as symbol]: session, [sessionLifecycleKey as symbol]: lifecycle },
      stubs: { IonRouterOutlet: Outlet },
    },
  });
  return { wrapper, unmounted, mounted: () => mounts, router };
}

describe('application session boundary', () => {
  test('shows startup checking before exposing any routed content', () => {
    const { api, intent } = dependencies();
    const { wrapper, mounted } = harness(createAuthSession(api, intent));
    expect(wrapper.get('[role="status"]').text()).toBe('Checking your session…');
    expect(wrapper.find('[data-test="routed-content"]').exists()).toBe(false);
    expect(mounted()).toBe(0);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  test('keeps content hidden until the asynchronous startup check is verified', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    const { wrapper } = harness(session);
    const check = session.initialize();
    await flushPromises();
    expect(wrapper.find('[data-test="routed-content"]').exists()).toBe(false);
    response.resolve(user);
    await check;
    await flushPromises();
    expect(wrapper.get('[data-test="routed-content"]').text()).toBe('Test Person');
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });

  test('allows guest route presentation after a confirmed anonymous result', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const session = createAuthSession(api, intent);
    const { wrapper } = harness(session);
    await session.initialize();
    await flushPromises();
    expect(wrapper.get('[data-test="routed-content"]').text()).toBe('Guest page');
  });

  test('shows recovery controls rather than routed content on uncertain session validity', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    const session = createAuthSession(api, intent);
    const { wrapper } = harness(session);
    await session.initialize();
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('Unable to verify your session. Please try again.');
    expect(wrapper.find('[data-test="routed-content"]').exists()).toBe(false);
  });

  test('recreates routed content when a guest obtains a verified identity', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const login = Promise.withResolvers<CurrentUser>();
    api.signIn.mockReturnValueOnce(login.promise);
    const session = createAuthSession(api, intent);
    const { wrapper, mounted, unmounted } = harness(session);
    await session.initialize();
    await flushPromises();
    expect(mounted()).toBe(1);
    const signingIn = session.signIn({ email: user.email, password: 'synthetic password' });
    await flushPromises();
    expect(wrapper.get('[data-test="routed-content"]').text()).toBe('Guest page');
    expect(mounted()).toBe(1);
    login.resolve(user);
    await signingIn;
    await flushPromises();
    expect(unmounted).toEqual([1]);
    expect(mounted()).toBe(2);
    expect(wrapper.get('[data-test="routed-content"]').text()).toBe('Test Person');
  });

  test('destroys cached identity content at logout start and does not restore it after failure', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    const remoteLogout = Promise.withResolvers<void>();
    api.signOut.mockReturnValueOnce(remoteLogout.promise);
    const session = createAuthSession(api, intent);
    const { wrapper, unmounted } = harness(session);
    await session.initialize();
    await flushPromises();
    const signingOut = session.signOut();
    await flushPromises();
    expect(unmounted).toEqual([1]);
    expect(wrapper.text()).not.toContain('Test Person');
    expect(wrapper.find('[data-test="routed-content"]').exists()).toBe(false);
    expect(wrapper.get('[role="status"]').text()).toBe('Signing out…');
    remoteLogout.reject(new ApiError({ kind: 'network' }));
    await signingOut;
    await flushPromises();
    expect(wrapper.find('[data-test="routed-content"]').exists()).toBe(false);
    expect(wrapper.get('[role="alert"]').text()).toContain('Remote sign-out could not be confirmed.');
    expect(wrapper.text()).not.toContain('Test Person');
  });

  test('removes previously authenticated content while revalidation is pending and after rejection', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockResolvedValueOnce(user).mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    const { wrapper, unmounted } = harness(session);
    await session.initialize();
    await flushPromises();
    const check = session.revalidate();
    await flushPromises();
    expect(unmounted).toEqual([1]);
    expect(wrapper.text()).not.toContain('Test Person');
    response.reject(new ApiError({ kind: 'http', status: 401 }));
    await check;
    await flushPromises();
    expect(wrapper.get('[data-test="routed-content"]').text()).toBe('Guest page');
    expect(wrapper.text()).not.toContain('Test Person');
  });

  test('never constructs routed content when reopening with pending logout intent', async () => {
    const { api, intent } = dependencies();
    intent.isPending.mockReturnValue(true);
    const session = createAuthSession(api, intent);
    const { wrapper, mounted } = harness(session);
    await session.initialize();
    await flushPromises();
    expect(mounted()).toBe(0);
    expect(wrapper.find('[data-test="routed-content"]').exists()).toBe(false);
    expect(wrapper.get('[role="alert"]').text()).toContain('Remote sign-out has not been confirmed.');
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });
});

test('an anonymous current protected route stays hidden until its redirect has committed', async () => {
  const { api, intent } = dependencies();
  api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
  const session = createAuthSession(api, intent);
  const { wrapper, router, mounted } = harness(session);
  await router.isReady();
  await router.push('/tabs/products');
  await session.initialize();
  await flushPromises();
  expect(router.currentRoute.value.path).toBe('/tabs/products');
  expect(wrapper.find('[data-test="routed-content"]').exists()).toBe(false);
  expect(mounted()).toBe(0);
  await router.push('/login');
  await flushPromises();
  expect(wrapper.get('[data-test="routed-content"]').text()).toBe('Guest page');
});

test('lifecycle startup and failure block verified identity without changing authentication', async () => {
  const { api, intent } = dependencies();
  api.getCurrentUser.mockResolvedValueOnce(user);
  const session = createAuthSession(api, intent);
  await session.initialize();
  const lifecycle = testLifecycle('starting');
  const { wrapper, mounted, unmounted } = harness(session, lifecycle.lifecycle);
  expect(mounted()).toBe(0);
  expect(wrapper.text()).toContain('Starting session support…');
  lifecycle.setStatus('ready');
  await flushPromises();
  expect(wrapper.text()).toContain('Test Person');
  lifecycle.setStatus('failed');
  await flushPromises();
  expect(unmounted).toEqual([1]);
  expect(wrapper.text()).not.toContain('Test Person');
  expect(wrapper.get('[role="alert"]').text()).toContain('Restart the application.');
  expect(session.state.value.status).toBe('authenticated');
  expect(api.signOut).not.toHaveBeenCalled();
});
