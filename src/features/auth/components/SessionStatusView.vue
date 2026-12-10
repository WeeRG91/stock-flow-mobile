<template>
  <ion-page>
    <app-page-header title="Stock Flow Mobile" />

    <ion-content class="ion-padding">
      <section class="session-status">
        <h1>Session status</h1>

        <ion-spinner v-if="!isProblem" aria-hidden="true" />
        <p :role="isProblem ? 'alert' : 'status'">
          {{ message }}
        </p>

        <ion-button v-if="startup === 'failed'" @click="restartApplication"> Restart application </ion-button>

        <template v-if="!startup">
          <template v-if="state.status === 'unavailable'">
            <ion-button @click="session.revalidate"> Retry session check </ion-button>
            <ion-button fill="outline" @click="session.signOut"> Sign out </ion-button>
          </template>

          <ion-button v-if="state.status === 'logout-pending'" @click="session.signOut"> Retry sign-out </ion-button>
        </template>
      </section>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonButton, IonContent, IonPage, IonSpinner } from '@ionic/vue';
import { computed } from 'vue';

import { useAuthSession } from '../useAuthSession';

import AppPageHeader from '@/shared/components/AppPageHeader.vue';

const props = defineProps<{
  startup?: 'starting' | 'failed';
}>();

function restartApplication(): void {
  window.location.reload();
}

const session = useAuthSession();
const state = session.state;

const isProblem = computed(() => {
  if (props.startup) {
    return props.startup === 'failed';
  }

  return state.value.status === 'unavailable' || state.value.status === 'logout-pending';
});

const message = computed(() => {
  if (props.startup === 'starting') {
    return 'Starting session support…';
  }

  if (props.startup === 'failed') {
    return 'Session support could not start. Restart the application.';
  }

  const current = state.value;

  if (current.status === 'unavailable' || current.status === 'logout-pending') {
    return current.message;
  }

  return current.status === 'signing-out' ? 'Signing out…' : 'Checking your session…';
});
</script>

<style scoped>
.session-status {
  max-width: 40rem;
  margin: 1rem auto;
  padding: 1.5rem;
  border: 1px solid var(--sf-border);
  border-radius: 0.75rem;
  background: var(--sf-surface);
}

h1 {
  margin-top: 0;
  font-size: 1.5rem;
}

p {
  line-height: 1.6;
}
</style>
