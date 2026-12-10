<template>
  <ion-app>
    <ion-router-outlet v-if="canShowRoutes" :key="outletKey" />
    <session-status-view v-else :startup="startup" />
  </ion-app>
</template>

<script setup lang="ts">
import { IonApp, IonRouterOutlet } from '@ionic/vue';
import { computed, inject } from 'vue';

import SessionStatusView from '@/features/auth/components/SessionStatusView.vue';
import { useAuthSession } from '@/features/auth/useAuthSession';
import { useRoute } from 'vue-router';
import { sessionLifecycleKey } from './app/sessionLifecycle';

const lifecycle = inject(sessionLifecycleKey);

if (!lifecycle) {
  throw new Error('Session lifecycle was not provided.');
}

const startup = computed(() => {
  const status = lifecycle.status.value;

  if (status === 'ready') {
    return undefined;
  }

  return status === 'starting' ? 'starting' : 'failed';
});

const session = useAuthSession();
const state = session.state;

const route = useRoute();

const canShowRoutes = computed(() => {
  if (startup.value) {
    return false;
  }

  const status = state.value.status;

  if (status === 'authenticated') {
    return true;
  }

  const guestState = status === 'unauthenticated' || status === 'authenticating';

  const protectedRoute = route.matched.some((record) => record.meta.requiresAuth === true);

  return guestState && !protectedRoute;
});

const outletKey = computed(() => session.user.value?.id ?? 'guest');
</script>
