import type * as IonicVue from '@ionic/vue';
import { IonButton } from '@ionic/vue';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';

import { authApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import LoginPage from '@/features/auth/pages/LoginPage.vue';
import { ApiError } from '@/infrastructure/http/ApiError';

const lifecycle = vi.hoisted(() => ({ leave: undefined as (() => void) | undefined }));
vi.mock('@/features/auth/api', () => ({ authApi: { signIn: vi.fn() } }));
vi.mock('@ionic/vue', async (importOriginal) => {
  const actual = await importOriginal<typeof IonicVue>();
  return {
    ...actual,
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

async function fillForm(wrapper: VueWrapper): Promise<void> {
  await wrapper.get('#login-email').setValue('person@example.invalid');
  await wrapper.get('#login-password').setValue(' synthetic password ');
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.mocked(authApi.signIn).mockReset();
    lifecycle.leave = undefined;
  });

  test('labels required email/password inputs and provides a fallback Back destination', () => {
    const wrapper = mount(LoginPage);
    expect(wrapper.get('h1').text()).toBe('Sign in to Stock Flow');
    expect(wrapper.get('label[for="login-email"]').text()).toBe('Email');
    expect(wrapper.get('label[for="login-password"]').text()).toBe('Password');
    expect(wrapper.get('#login-email').attributes()).toMatchObject({ type: 'email', required: '', maxlength: '256' });
    expect(wrapper.get('#login-password').attributes()).toMatchObject({
      type: 'password',
      required: '',
      autocomplete: 'current-password',
    });
    expect(wrapper.get('ion-back-button').attributes('default-href')).toBe('/tabs/more');
    expect(authApi.signIn).not.toHaveBeenCalled();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  test.each(['email', 'password'])('rejects a missing %s without contacting the service', async (missing) => {
    const wrapper = mount(LoginPage);
    await fillForm(wrapper);
    await wrapper.get(`#login-${missing}`).setValue(missing === 'email' ? '   ' : '');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.get('[role="alert"]').text()).toBe('Enter your email and password.');
    expect(authApi.signIn).not.toHaveBeenCalled();
  });

  test('disables inputs, announces pending state and prevents duplicate submission', async () => {
    const pending = Promise.withResolvers<CurrentUser>();
    vi.mocked(authApi.signIn).mockReturnValueOnce(pending.promise);
    const wrapper = mount(LoginPage);
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await wrapper.get('form').trigger('submit');
    expect(authApi.signIn).toHaveBeenCalledTimes(1);
    expect(wrapper.get('form').attributes('aria-busy')).toBe('true');
    expect(wrapper.get('#login-email').attributes('disabled')).toBeDefined();
    expect(wrapper.get('#login-password').attributes('disabled')).toBeDefined();
    expect(wrapper.getComponent(IonButton).props('disabled')).toBe(true);
    expect(wrapper.get('[role="status"]').text()).toBe('Signing in…');
    expect(authApi.signIn).toHaveBeenCalledWith(
      { email: 'person@example.invalid', password: ' synthetic password ' },
      expect.any(AbortSignal),
    );
    pending.resolve(user);
    await flushPromises();
    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.get('[role="status"]').text()).toBe('Signed in as Test Person.');
    expect(wrapper.getComponent(IonButton).props('routerLink')).toBe('/tabs/home');
    lifecycle.leave?.();
    await nextTick();
    expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('');
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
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
  ])('shows a safe failure and clears the password: $message', async ({ error, message }) => {
    vi.mocked(authApi.signIn).mockRejectedValueOnce(error);
    const wrapper = mount(LoginPage);
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe(message);
    expect(wrapper.text()).not.toContain('Synthetic internal detail');
    expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('');
    expect(wrapper.get('form').attributes('aria-busy')).toBe('false');
    expect(wrapper.getComponent(IonButton).props('disabled')).toBe(false);
    expect(authApi.signIn).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).not.toContain('Signed in as');
  });

  test.each(['leave', 'unmount'])(
    'aborts pending work on %s and ignores a late successful response',
    async (action) => {
      const pending = Promise.withResolvers<CurrentUser>();
      vi.mocked(authApi.signIn).mockReturnValueOnce(pending.promise);
      const wrapper = mount(LoginPage);
      await fillForm(wrapper);
      const passwordInput = wrapper.get('#login-password').element as HTMLInputElement;
      await wrapper.get('form').trigger('submit');
      const signal = vi.mocked(authApi.signIn).mock.calls[0]![1]!;
      if (action === 'leave') {
        lifecycle.leave?.();
      } else {
        wrapper.unmount();
      }
      await nextTick();
      expect(signal.aborted).toBe(true);
      if (action === 'leave') {
        expect(passwordInput.value).toBe('');
      }
      pending.resolve(user);
      await flushPromises();
      if (action === 'leave') {
        expect(wrapper.find('form').exists()).toBe(true);
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
        expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      }
    },
  );

  test('a previous request cannot clear or overwrite a newer attempt after leaving', async () => {
    const previous = Promise.withResolvers<CurrentUser>();
    const current = Promise.withResolvers<CurrentUser>();
    vi.mocked(authApi.signIn).mockReturnValueOnce(previous.promise).mockReturnValueOnce(current.promise);
    const wrapper = mount(LoginPage);
    await fillForm(wrapper);
    await wrapper.get('form').trigger('submit');
    lifecycle.leave?.();
    await nextTick();
    await wrapper.get('#login-password').setValue('new synthetic password');
    await wrapper.get('form').trigger('submit');
    previous.reject(new ApiError({ kind: 'network' }));
    await flushPromises();
    expect(wrapper.get('form').attributes('aria-busy')).toBe('true');
    expect((wrapper.get('#login-password').element as HTMLInputElement).value).toBe('new synthetic password');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    current.resolve(user);
    await flushPromises();
    expect(wrapper.get('[role="status"]').text()).toContain('Signed in as Test Person.');
  });
});
