<template>
  <ion-page>
    <app-page-header title="More" />

    <ion-content class="ion-padding">
      <h1>More options</h1>

      <template v-if="user">
        <p>Signed in as {{ user.displayName }}.</p>
        <ion-button @click="session.signOut"> Sign out </ion-button>
      </template>

      <template v-else-if="state.status === 'unauthenticated'">
        <p>Sign in with your existing Stock Flow account.</p>
        <ion-button router-link="/login"> Sign in </ion-button>
      </template>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonButton, IonContent, IonPage } from '@ionic/vue';

import { useAuthSession } from '@/features/auth/useAuthSession';
import AppPageHeader from '@/shared/components/AppPageHeader.vue';

const session = useAuthSession();
const user = session.user;
const state = session.state;
</script>
