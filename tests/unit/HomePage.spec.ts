import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';

import HomePage from '@/features/home/pages/HomePage.vue';

describe('HomePage', () => {
  test('renders the application title', () => {
    const wrapper = mount(HomePage);
    expect(wrapper.get('ion-title').text()).toBe('Stock Flow Mobile');
  });

  test('introduces the application and its navigation', () => {
    const wrapper = mount(HomePage);
    expect(wrapper.get('h1').text()).toBe('Welcome to Stock Flow Mobile');
    expect(wrapper.text()).toContain('Use the tabs below to explore Products, Inventory and More.');
  });

  test('clearly identifies the unavailable business features', () => {
    const wrapper = mount(HomePage);
    expect(wrapper.text()).toContain('Product and inventory features are not available yet.');
  });
});
