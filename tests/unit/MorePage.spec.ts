import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';

import MorePage from '@/features/more/pages/MorePage.vue';

describe('MorePage', () => {
  test('shows the page title and explains that additional options are unavailable', () => {
    const wrapper = mount(MorePage);

    expect(wrapper.get('ion-title').text()).toBe('More');
    expect(wrapper.get('h1').text()).toBe('More options');
    expect(wrapper.text()).toContain('No additional options are available yet.');
    expect(wrapper.findAll('a, button')).toHaveLength(0);
  });
});
