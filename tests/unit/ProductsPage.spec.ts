import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';

import ProductsPage from '@/features/products/pages/ProductsPage.vue';

describe('ProductsPage', () => {
  test('renders the Products page title', () => {
    const wrapper = mount(ProductsPage);

    expect(wrapper.get('ion-title').text()).toBe('Products');
  });

  test('clearly identifies catalogue functionality as not available yet', () => {
    const wrapper = mount(ProductsPage);

    expect(wrapper.get('h1').text()).toBe('Products catalogue');
    expect(wrapper.text()).toContain('Not available yet');
    expect(wrapper.text()).toContain('Product search and catalogue information will be introduced in a future task.');
  });
});
