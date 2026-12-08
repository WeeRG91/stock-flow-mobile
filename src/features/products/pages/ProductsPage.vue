<template>
  <ion-page>
    <app-page-header title="Products" />

    <ion-content class="ion-padding">
      <feature-unavailable
        heading="Products catalogue"
        description="Product search and catalogue information will be introduced in a future task."
      />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonContent, IonPage } from '@ionic/vue';
import AppPageHeader from '@/shared/components/AppPageHeader.vue';
import FeatureUnavailable from '@/shared/components/FeatureUnavailable.vue';
</script>
