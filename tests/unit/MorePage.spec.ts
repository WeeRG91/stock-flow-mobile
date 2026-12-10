import { IonButton } from '@ionic/vue';
import type { VueWrapper } from '@vue/test-utils';
import { flushPromises, mount } from '@vue/test-utils';
import type { Mocked } from 'vitest';
import { describe, expect, test, vi } from 'vitest';

import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import type { AuthSession } from '@/features/auth/session';
import { createAuthSession } from '@/features/auth/session';
import { authSessionKey } from '@/features/auth/useAuthSession';
import MorePage from '@/features/more/pages/MorePage.vue';
import { ApiError } from '@/infrastructure/http/ApiError';

const user: CurrentUser = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
  capabilities: ['CatalogRead'],
};

function dependencies(): { api: Mocked<AuthApi>; session: AuthSession } {
  const api: Mocked<AuthApi> = { signIn: vi.fn(), signOut: vi.fn(), getCurrentUser: vi.fn() };
  const session = createAuthSession(api, { isPending: () => false, markPending: vi.fn(), clear: vi.fn() });
  return { api, session };
}

function mountMore(session: AuthSession): VueWrapper {
  return mount(MorePage, { global: { provide: { [authSessionKey as symbol]: session } } });
}

describe('MorePage session actions', () => {
  test('shows verified identity and a sign-out action instead of another sign-in entry', async () => {
    const { api, session } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    await session.initialize();
    const wrapper = mountMore(session);
    expect(wrapper.get('ion-title').text()).toBe('More');
    expect(wrapper.get('h1').text()).toBe('More options');
    expect(wrapper.text()).toContain('Signed in as Test Person.');
    expect(wrapper.getComponent(IonButton).text()).toBe('Sign out');
    expect(wrapper.get('ion-button').attributes('href')).toBeUndefined();
    expect(api.signOut).not.toHaveBeenCalled();
  });

  test('clears visible identity immediately and delegates logout to the shared owner', async () => {
    const { api, session } = dependencies();
    const response = Promise.withResolvers<void>();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockReturnValueOnce(response.promise);
    await session.initialize();
    const wrapper = mountMore(session);
    await wrapper.getComponent(IonButton).trigger('click');
    await flushPromises();
    expect(api.signOut).toHaveBeenCalledTimes(1);
    expect(session.state.value.status).toBe('signing-out');
    expect(wrapper.text()).not.toContain('Test Person');
    expect(wrapper.findAllComponents(IonButton)).toHaveLength(0);
    response.resolve();
    await flushPromises();
    expect(session.state.value.status).toBe('unauthenticated');
    expect(wrapper.getComponent(IonButton).text()).toBe('Sign in');
    expect(wrapper.getComponent(IonButton).props('routerLink')).toBe('/login');
  });

  test('does not offer sign-in or old identity when remote logout remains unconfirmed', async () => {
    const { api, session } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    await session.initialize();
    const wrapper = mountMore(session);
    await wrapper.getComponent(IonButton).trigger('click');
    await flushPromises();
    expect(session.state.value.status).toBe('logout-pending');
    expect(wrapper.text()).not.toContain('Test Person');
    expect(wrapper.findAllComponents(IonButton)).toHaveLength(0);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('retains a sign-in fallback only for confirmed unauthenticated state', async () => {
    const { api, session } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401 }));
    await session.initialize();
    const wrapper = mountMore(session);
    expect(wrapper.text()).toContain('Sign in with your existing Stock Flow account.');
    expect(wrapper.getComponent(IonButton).props('routerLink')).toBe('/login');
    expect(api.signIn).not.toHaveBeenCalled();
  });

  test('offers no session actions while validity is unavailable', async () => {
    const { api, session } = dependencies();
    api.getCurrentUser.mockRejectedValueOnce(new ApiError({ kind: 'network' }));
    await session.initialize();
    const wrapper = mountMore(session);
    expect(wrapper.findAllComponents(IonButton)).toHaveLength(0);
    expect(api.signIn).not.toHaveBeenCalled();
    expect(api.signOut).not.toHaveBeenCalled();
  });
});
