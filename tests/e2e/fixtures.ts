import { test as base } from '@playwright/test';

import { installAuthMock } from './support/authMock';

export { expect } from '@playwright/test';
export const test = base.extend({
  page: async ({ page }, use) => {
    await installAuthMock(page, true);
    await use(page);
  },
});
