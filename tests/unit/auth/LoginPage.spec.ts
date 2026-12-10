import type * as IonicVue from '@ionic/vue';
import { IonButton } from '@ionic/vue';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises, mount } from '@vue/test-utils';
import type { Mocked } from 'vitest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';

import { testLifecycle } from './testLifecycle';
import { createTestRouter } from './testRouter';

import App from '@/App.vue';
import { sessionLifecycleKey } from '@/app/sessionLifecycle';
import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import LoginPage from '@/features/auth/pages/LoginPage.vue';
import type { AuthSession } from '@/features/auth/session';
import { createAuthSession } from '@/features/auth/session';
import { authSessionKey } from '@/features/auth/useAuthSession';
import { ApiError } from '@/infrastructure/http/ApiError';

const lifecycle = vi.hoisted(() => ({
  enter: undefined as (() => void) | undefined,
  leave: undefined as (() => void) | undefined,
}));
vi.mock('@ionic/vue', async (importOriginal) => {
  const actual = await importOriginal<typeof IonicVue>();
  return {
    ...actual,
    onIonViewWillEnter: (callback: () => void): void => {
      lifecycle.enter = callback;
    },
    onIonViewWillLeave: (callback: () => void): void => {
      lifecycle.leave = callback;
    },
  };
});

const user: CurrentUser = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
  capabilities: ['CatalogRead'],
};

async function createOwner(
  initialUser: CurrentUser | null = null,
): Promise<{ api: Mocked<AuthApi>; session: AuthSession }> {
  const api: Mocked<AuthApi> = { signIn: vi.fn(), signOut: vi.fn(), getCurrentUser: vi.fn() };
  if (initialUser) api.getCurrentUser.mockResolvedValueOnce(initialUser);
  else api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
  const session = createAuthSession(api, { isPending: () => false, markPending: vi.fn(), clear: vi.fn() });
  await session.initialize();
  return { api, session };
}

function mountLogin(session: AuthSession): VueWrapper {
  return mount(LoginPage, {
    global: {
      provide: { [authSessionKey as symbol]: session, [sessionLifecycleKey as symbol]: testLifecycle().lifecycle },
    },
  });
}

async function fillForm(wrapper: VueWrapper): Promise<void> {
  await wrapper.get('#login-email').setValue('person@example.invalid');
  await wrapper.get('#login-password').setValue(' synthetic password ');
}

describe('LoginPage with shared session', () => {
  beforeEach(() => {
    lifecycle.enter = undefined;
    lifecycle.leave = undefined;
  });

  test('labels required inputs without a Back destination into protected tabs', async () => {
    const { api, session } = await createOwner();
    const wrapper = mountLogin(session);
    expect(wrapper.get('h1').text()).toBe('Sign in to Stock Flow');
    expect(wrapper.get('label[for="login-email"]').text()).toBe('Email');
    expect(wrapper.get('label[for="login-password"]').text()).toBe('Password');
    expect(wrapper.get('#login-email').attributes()).toMatchObject({ type: 'email', required: '', maxlength: '256' });
    expect(wrapper.get('#login-password').attributes()).toMatchObject({
      type: 'password',
      required: '',
      autocomplete: 'current-password',
    });
    expect(wrapper.find('ion-back-button').exists()).toBe(false);
    expect(api.signIn).not.toHaveBeenCalled();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test.each(['email', 'password'])('rejects missing %s without contacting the owner API', async (missing) => {
    const { api, session } = await createOwner();
    const wrapper = mountLogin(session);
    await fillForm(wrapper);
    await wrapper.get(`#login-${missing}`).setValue(missing === 'email' ? '   ' : '');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.get('[role="alert"]').text()).toBe('Enter your email and password.');
    expect(api.signIn).not.toHaveBeenCalled();
  });

  test('derives pending state from the owner, blocks duplicates and displays verified success', async () => {
    const { api, session } = await createOwner();
    const response = Promise.withResolvers<CurrentUser>();
    api.signIn.mockReturnValueOnce(response.promise);
    const wrapper = mountLogin(session);
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await wrapper.get('form').trigger('submit');
    expect(api.signIn).toHaveBeenCalledTimes(1);
    expect(api.signIn.mock.calls[0]).toEqual([{ email: user.email, password: ' synthetic password ' }]);
    expect(wrapper.get('form').attributes('aria-busy')).toBe('true');
    expect(wrapper.get('#login-email').attributes('disabled')).toBeDefined();
    expect(wrapper.get('#login-password').attributes('disabled')).toBeDefined();
    expect(wrapper.getComponent(IonButton).props('disabled')).toBe(true);
    expect(wrapper.get('[role="status"]').text()).toBe('Signing in…');
    response.resolve(user);
    await flushPromises();
    expect(session.user.value).toEqual(user);
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.get('[role="status"]').text()).toBe('Signed in as Test Person.');
    expect(wrapper.getComponent(IonButton).props('routerLink')).toBe('/tabs/home');
    api.signOut.mockResolvedValueOnce(undefined);
    await session.signOut();
    await flushPromises();
    expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('');
  });

  test.each([
    {
      error: new ApiError({ kind: 'http', status: 401 }),
      message: 'Sign-in could not be verified. Check your credentials before trying again.',
    },
    { error: new ApiError({ kind: 'http', status: 429 }), message: 'Too many requests. Please try again later.' },
    { error: new ApiError({ kind: 'network' }), message: 'Unable to reach the server.' },
    { error: new ApiError({ kind: 'invalid-response' }), message: 'The server returned an unexpected response.' },
    { error: new Error('Synthetic internal detail'), message: 'Sign-in could not be completed.' },
  ])('clears the password and uses safe local feedback: $message', async ({ error, message }) => {
    const { api, session } = await createOwner();
    api.signIn.mockRejectedValueOnce(error);
    const wrapper = mountLogin(session);
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe(message);
    expect(wrapper.text()).not.toContain('Synthetic internal detail');
    expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('');
    expect(session.user.value).toBeNull();
    expect(api.signIn).toHaveBeenCalledTimes(1);
  });

  test('clears a draft password and local error on leaving, then allows a fresh entry', async () => {
    const { api, session } = await createOwner();
    const wrapper = mountLogin(session);
    await wrapper.get('form').trigger('submit');
    await wrapper.get('#login-password').setValue('synthetic draft');
    lifecycle.leave?.();
    await nextTick();
    expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    lifecycle.enter?.();
    api.signIn.mockResolvedValueOnce(user);
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(session.user.value).toEqual(user);
  });

  test.each(['leave', 'unmount'] as const)(
    'leaving by %s does not cancel the owner login or erase its eventual verified session',
    async (action) => {
      const { api, session } = await createOwner();
      const response = Promise.withResolvers<CurrentUser>();
      api.signIn.mockReturnValueOnce(response.promise);
      const wrapper = mountLogin(session);
      await fillForm(wrapper);
      await wrapper.get('form').trigger('submit');
      if (action === 'leave') lifecycle.leave?.();
      else wrapper.unmount();
      await nextTick();
      expect(session.state.value.status).toBe('authenticating');
      expect(api.signIn.mock.calls[0]).toHaveLength(1);
      if (action === 'leave') expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('');
      response.resolve(user);
      await flushPromises();
      expect(session.user.value).toEqual(user);
      expect(api.signOut).not.toHaveBeenCalled();
    },
  );

  test('a failed attempt from an earlier page visit cannot add an error after re-entry', async () => {
    const { api, session } = await createOwner();
    const response = Promise.withResolvers<CurrentUser>();
    api.signIn.mockReturnValueOnce(response.promise).mockResolvedValueOnce(user);
    const wrapper = mountLogin(session);
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    lifecycle.leave?.();
    lifecycle.enter?.();
    response.reject(new ApiError({ kind: 'http', status: 401 }));
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('');
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(session.user.value).toEqual(user);
  });

  test('leaving a verified confirmation does not sign out or clear the application user', async () => {
    const { api, session } = await createOwner(user);
    const wrapper = mountLogin(session);
    expect(wrapper.get('[role="status"]').text()).toBe('Signed in as Test Person.');
    lifecycle.leave?.();
    wrapper.unmount();
    expect(session.user.value).toEqual(user);
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('verified confirmation survives root outlet recreation because identity belongs to the owner', async () => {
    const { api, session } = await createOwner();
    api.signIn.mockResolvedValueOnce(user);
    const wrapper = mount(App, {
      global: {
        plugins: [createTestRouter()],
        provide: { [authSessionKey as symbol]: session, [sessionLifecycleKey as symbol]: testLifecycle().lifecycle },
        stubs: { IonRouterOutlet: LoginPage },
      },
    });
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[role="status"]').text()).toBe('Signed in as Test Person.');
    expect(wrapper.find('form').exists()).toBe(false);
    expect(api.signIn).toHaveBeenCalledTimes(1);
  });

  test('the application boundary replaces the form with recovery when login validity is unknown', async () => {
    const { api, session } = await createOwner();
    api.signIn.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    const wrapper = mount(App, {
      global: {
        plugins: [createTestRouter()],
        provide: { [authSessionKey as symbol]: session, [sessionLifecycleKey as symbol]: testLifecycle().lifecycle },
        stubs: { IonRouterOutlet: LoginPage },
      },
    });
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Sign-in could not be verified. Check your session before continuing.',
    );
    expect(wrapper.text()).toContain('Retry session check');
    expect(session.user.value).toBeNull();
  });
});
