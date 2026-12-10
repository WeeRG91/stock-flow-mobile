import { IonButton } from '@ionic/vue';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises, mount } from '@vue/test-utils';
import type { Mocked } from 'vitest';
import { describe, expect, test, vi } from 'vitest';

import type { AuthApi } from '@/features/auth/api';
import SessionStatusView from '@/features/auth/components/SessionStatusView.vue';
import type { CurrentUser } from '@/features/auth/contracts';
import type { LogoutIntent } from '@/features/auth/logoutIntent';
import type { AuthSession } from '@/features/auth/session';
import { createAuthSession } from '@/features/auth/session';
import { authSessionKey } from '@/features/auth/useAuthSession';
import { ApiError } from '@/infrastructure/http/ApiError';

function dependencies(): { api: Mocked<AuthApi>; intent: Mocked<LogoutIntent> } {
  return {
    api: { signIn: vi.fn(), signOut: vi.fn(), getCurrentUser: vi.fn() },
    intent: { isPending: vi.fn(() => false), markPending: vi.fn(), clear: vi.fn() },
  };
}

function mountStatus(session: AuthSession): VueWrapper {
  return mount(SessionStatusView, { global: { provide: { [authSessionKey as symbol]: session } } });
}

function action(wrapper: VueWrapper, label: string): VueWrapper {
  const button = wrapper.findAllComponents(IonButton).find((candidate) => candidate.text() === label);
  if (!button) throw new Error(`Missing action: ${label}`);
  return button;
}

describe('SessionStatusView', () => {
  test.each(['starting', 'failed'] as const)(
    'startup %s takes priority over auth recovery without changing the session',
    async (startup) => {
      const { api, intent } = dependencies();
      intent.isPending.mockReturnValue(true);
      const session = createAuthSession(api, intent);
      await session.initialize();
      const wrapper = mount(SessionStatusView, {
        props: { startup },
        global: { provide: { [authSessionKey as symbol]: session } },
      });
      expect(wrapper.findAllComponents(IonButton).map((button) => button.text())).toEqual(
        startup === 'failed' ? ['Restart application'] : [],
      );
      expect(wrapper.get(startup === 'failed' ? '[role="alert"]' : '[role="status"]').text()).toBe(
        startup === 'failed'
          ? 'Session support could not start. Restart the application.'
          : 'Starting session support…',
      );
      expect(wrapper.find('ion-spinner').exists()).toBe(startup === 'starting');
      expect(session.state.value.status).toBe('logout-pending');
      expect(api.signOut).not.toHaveBeenCalled();
      expect(api.getCurrentUser).not.toHaveBeenCalled();
      await wrapper.setProps({ startup: undefined });
      expect(wrapper.findAllComponents(IonButton).map((button) => button.text())).toEqual(['Retry sign-out']);
    },
  );

  test('announces initial checking without starting requests or showing user identity', () => {
    const { api, intent } = dependencies();
    const wrapper = mountStatus(createAuthSession(api, intent));
    expect(wrapper.get('ion-title').text()).toBe('Stock Flow Mobile');
    expect(wrapper.get('h1').text()).toBe('Session status');
    expect(wrapper.get('[role="status"]').text()).toBe('Checking your session…');
    expect(wrapper.get('ion-spinner').attributes('aria-hidden')).toBe('true');
    expect(wrapper.findAllComponents(IonButton)).toHaveLength(0);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    expect(intent.isPending).not.toHaveBeenCalled();
  });

  test('keeps recovery controls absent while a session check is in flight', async () => {
    const { api, intent } = dependencies();
    const response = Promise.withResolvers<CurrentUser>();
    api.getCurrentUser.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    const wrapper = mountStatus(session);
    const check = session.initialize();
    await flushPromises();
    expect(wrapper.get('[role="status"]').text()).toBe('Checking your session…');
    expect(wrapper.findAllComponents(IonButton)).toHaveLength(0);
    expect(session.user.value).toBeNull();
    response.reject(new ApiError({ kind: 'network' }));
    await check;
  });

  test('shows a safe unavailable message and retries verification only on user action', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser
      .mockRejectedValueOnce(new Error('Synthetic internal backend detail'))
      .mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    const session = createAuthSession(api, intent);
    const wrapper = mountStatus(session);
    await session.initialize();
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('Unable to verify your session. Please try again.');
    expect(wrapper.text()).not.toContain('Synthetic internal backend detail');
    expect(wrapper.find('ion-spinner').exists()).toBe(false);
    expect(wrapper.findAllComponents(IonButton).map((button) => button.text())).toEqual([
      'Retry session check',
      'Sign out',
    ]);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
    await action(wrapper, 'Retry session check').trigger('click');
    await flushPromises();
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
    expect(session.state.value.status).toBe('unauthenticated');
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('offers only logout reconciliation when intent is pending and announces in-flight sign-out', async () => {
    const { api, intent } = dependencies();
    intent.isPending.mockReturnValue(true);
    const response = Promise.withResolvers<void>();
    api.signOut.mockReturnValueOnce(response.promise);
    const session = createAuthSession(api, intent);
    const wrapper = mountStatus(session);
    await session.initialize();
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('Remote sign-out has not been confirmed.');
    expect(wrapper.findAllComponents(IonButton).map((button) => button.text())).toEqual(['Retry sign-out']);
    await action(wrapper, 'Retry sign-out').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="status"]').text()).toBe('Signing out…');
    expect(wrapper.find('ion-spinner').exists()).toBe(true);
    expect(wrapper.findAllComponents(IonButton)).toHaveLength(0);
    expect(api.signOut).toHaveBeenCalledTimes(1);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    response.resolve();
    await flushPromises();
    expect(session.state.value.status).toBe('unauthenticated');
    expect(intent.clear).toHaveBeenCalledTimes(1);
  });

  test('a failed retry keeps logout pending and never offers session restoration', async () => {
    const { api, intent } = dependencies();
    intent.isPending.mockReturnValue(true);
    api.signOut.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    const session = createAuthSession(api, intent);
    const wrapper = mountStatus(session);
    await session.initialize();
    await flushPromises();
    await action(wrapper, 'Retry sign-out').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('Remote sign-out could not be confirmed. Please retry sign-out.');
    expect(wrapper.findAllComponents(IonButton).map((button) => button.text())).toEqual(['Retry sign-out']);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    expect(intent.clear).not.toHaveBeenCalled();
  });

  test('allows explicit sign-out from unavailable state without claiming the old session was invalid', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    const wrapper = mountStatus(session);
    await session.initialize();
    await flushPromises();
    await action(wrapper, 'Sign out').trigger('click');
    await flushPromises();
    expect(intent.markPending).toHaveBeenCalledTimes(1);
    expect(api.signOut).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('unauthenticated');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('exposes safe storage-recovery information without leaking the underlying storage error', async () => {
    const { api, intent } = dependencies();
    intent.isPending.mockImplementation(() => {
      throw new Error('Synthetic internal storage detail');
    });
    const session = createAuthSession(api, intent);
    const wrapper = mountStatus(session);
    await session.initialize();
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('Session storage is unavailable. Please try again.');
    expect(wrapper.text()).not.toContain('Synthetic internal storage detail');
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });
});
