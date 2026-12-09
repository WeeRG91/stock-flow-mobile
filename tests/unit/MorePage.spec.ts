import { IonButton } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';

import MorePage from '@/features/more/pages/MorePage.vue';

describe('MorePage', () => {
  test('shows the page title and links to sign-in for an existing account', () => {
    const wrapper = mount(MorePage);
    expect(wrapper.get('ion-title').text()).toBe('More');
    expect(wrapper.get('h1').text()).toBe('More options');
    expect(wrapper.text()).toContain('Sign in with your existing Stock Flow account.');
    expect(wrapper.getComponent(IonButton).props('routerLink')).toBe('/login');
    expect(wrapper.getComponent(IonButton).text()).toBe('Sign in');
  });
});
