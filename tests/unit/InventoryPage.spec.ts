import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';

import InventoryPage from '@/features/inventory/pages/InventoryPage.vue';

describe('InventoryPage', () => {
  test('renders the Inventory page title', () => {
    const wrapper = mount(InventoryPage);

    expect(wrapper.get('ion-title').text()).toBe('Inventory');
  });

  test('clearly identifies stock information as not available yet', () => {
    const wrapper = mount(InventoryPage);

    expect(wrapper.get('h1').text()).toBe('Inventory overview');
    expect(wrapper.text()).toContain('Not available yet');
    expect(wrapper.text()).toContain('Warehouse stock information will be introduced in a future task.');
  });
});
