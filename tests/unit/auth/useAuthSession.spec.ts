import { flushPromises, mount } from '@vue/test-utils';
import type { Mocked } from 'vitest';
import { describe, expect, test, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import type { AuthApi } from '@/features/auth/api';
import type { CurrentUser } from '@/features/auth/contracts';
import type { LogoutIntent } from '@/features/auth/logoutIntent';
import type { AuthSession } from '@/features/auth/session';
import { createAuthSession } from '@/features/auth/session';
import { authSessionKey, useAuthSession } from '@/features/auth/useAuthSession';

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

describe('session injection', () => {
  test('fails clearly when a component has no provided session instead of constructing a second owner', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const Consumer = defineComponent({
      setup() {
        useAuthSession();
        return () => h('p');
      },
    });
    try {
      expect(() => mount(Consumer)).toThrow('AuthSession has not been provided.');
    } finally {
      warning.mockRestore();
    }
  });

  test('two consumers receive the exact same reactive owner without triggering initialization', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    const session = createAuthSession(api, intent);
    const received: AuthSession[] = [];
    const Consumer = defineComponent({
      setup() {
        const shared = useAuthSession();
        received.push(shared);
        return () => h('p', shared.state.value.status);
      },
    });
    const Root = defineComponent({ setup: () => () => h('div', [h(Consumer), h(Consumer)]) });
    const wrapper = mount(Root, { global: { provide: { [authSessionKey as symbol]: session } } });
    expect(received).toEqual([session, session]);
    expect(wrapper.findAll('p').map((element) => element.text())).toEqual(['uninitialized', 'uninitialized']);
    expect(api.getCurrentUser).not.toHaveBeenCalled();
    expect(intent.isPending).not.toHaveBeenCalled();
    await session.initialize();
    await flushPromises();
    expect(wrapper.findAll('p').map((element) => element.text())).toEqual(['authenticated', 'authenticated']);
    expect(api.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  test('injected user presentation clears when the owner signs out', async () => {
    const { api, intent } = dependencies();
    api.getCurrentUser.mockResolvedValueOnce(user);
    api.signOut.mockResolvedValueOnce(undefined);
    const session = createAuthSession(api, intent);
    const Consumer = defineComponent({
      setup() {
        const shared = useAuthSession();
        return () => h('p', shared.user.value?.displayName ?? 'No verified user');
      },
    });
    const wrapper = mount(Consumer, { global: { provide: { [authSessionKey as symbol]: session } } });
    await session.initialize();
    await flushPromises();
    expect(wrapper.text()).toBe('Test Person');
    await session.signOut();
    await flushPromises();
    expect(wrapper.text()).toBe('No verified user');
  });

  test('independent application providers do not share another application instance user', async () => {
    const first = dependencies();
    const second = dependencies();
    first.api.getCurrentUser.mockResolvedValueOnce(user);
    const firstSession = createAuthSession(first.api, first.intent);
    const secondSession = createAuthSession(second.api, second.intent);
    const Consumer = defineComponent({
      setup() {
        const shared = useAuthSession();
        return () => h('p', shared.user.value?.displayName ?? 'No verified user');
      },
    });
    const firstWrapper = mount(Consumer, { global: { provide: { [authSessionKey as symbol]: firstSession } } });
    const secondWrapper = mount(Consumer, { global: { provide: { [authSessionKey as symbol]: secondSession } } });
    await firstSession.initialize();
    await flushPromises();
    expect(firstWrapper.text()).toBe('Test Person');
    expect(secondWrapper.text()).toBe('No verified user');
    expect(second.api.getCurrentUser).not.toHaveBeenCalled();
  });
});
