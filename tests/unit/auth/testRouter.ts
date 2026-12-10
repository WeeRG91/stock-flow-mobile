import type { Router } from 'vue-router';
import { createMemoryHistory, createRouter } from 'vue-router';

export function createTestRouter(): Router {
  const Page = { render: (): null => null };
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', redirect: '/login' },
      { path: '/login', name: 'Login', component: Page },
      {
        path: '/tabs',
        component: Page,
        meta: { requiresAuth: true },
        children: [
          { path: 'home', name: 'Home', component: Page },
          { path: 'products', name: 'Products', component: Page },
          { path: 'more', name: 'More', component: Page },
        ],
      },
    ],
  });
}
