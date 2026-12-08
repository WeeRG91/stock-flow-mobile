<template>
  <ion-page>
    <app-page-header title="Stock Flow Mobile" />

    <ion-content class="ion-padding">
      <section class="home-introduction">
        <h1>Welcome to Stock Flow Mobile</h1>
        <p>Use the tabs below to explore Products, Inventory and More.</p>
        <p class="home-introduction__note">Product and inventory features are not available yet.</p>
      </section>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonContent, IonPage } from '@ionic/vue';

import AppPageHeader from '@/shared/components/AppPageHeader.vue';
</script>

<style scoped>
.home-introduction {
  max-width: 40rem;
  margin: 1rem auto;
  padding: 1.5rem;
  border: 1px solid var(--sf-border);
  border-radius: 0.75rem;
  background: var(--sf-surface);
}

h1 {
  margin: 0 0 1rem;
  font-size: 1.5rem;
  line-height: 1.3;
}

p {
  line-height: 1.6;
}

.home-introduction__note {
  margin-bottom: 0;
  color: var(--sf-text-muted);
}
</style>
