<template>
  <ion-page>
    <app-page-header title="More" />

    <ion-content class="ion-padding">
      <h1>More options</h1>
      <p>Sign in with your existing Stock Flow account.</p>
      <ion-button router-link="/login">Sign in</ion-button>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonContent, IonPage, IonButton } from '@ionic/vue';
import AppPageHeader from '@/shared/components/AppPageHeader.vue';
</script>
