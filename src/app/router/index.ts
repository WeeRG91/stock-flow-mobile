import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';

import MainTabs from '@/app/layouts/MainTabs.vue';
import LoginPage from '@/features/auth/pages/LoginPage.vue';
import HomePage from '@/features/home/pages/HomePage.vue';
import InventoryPage from '@/features/inventory/pages/InventoryPage.vue';
import MorePage from '@/features/more/pages/MorePage.vue';
import ProductsPage from '@/features/products/pages/ProductsPage.vue';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/tabs/home',
  },
  {
    path: '/home',
    redirect: '/tabs/home',
  },
  {
    path: '/login',
    name: 'Login',
    component: LoginPage,
  },
  {
    path: '/tabs',
    component: MainTabs,
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: '/tabs/home',
      },
      {
        path: 'home',
        name: 'Home',
        component: HomePage,
      },
      {
        path: 'products',
        name: 'Products',
        component: ProductsPage,
      },
      {
        path: 'inventory',
        name: 'Inventory',
        component: InventoryPage,
      },
      {
        path: 'more',
        name: 'More',
        component: MorePage,
      },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

export default router;
