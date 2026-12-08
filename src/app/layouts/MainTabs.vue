<template>
  <ion-page>
    <ion-tabs>
      <ion-router-outlet />

      <ion-tab-bar slot="bottom" aria-label="Primary navigation">
        <ion-tab-button tab="home" href="/tabs/home">
          <ion-icon :icon="homeOutline" aria-hidden="true" />
          <ion-label>Home</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="products" href="/tabs/products">
          <ion-icon :icon="cubeOutline" aria-hidden="true" />
          <ion-label>Products</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="inventory" href="/tabs/inventory">
          <ion-icon :icon="layersOutline" aria-hidden="true" />
          <ion-label>Inventory</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="more" href="/tabs/more">
          <ion-icon :icon="ellipsisHorizontalOutline" aria-hidden="true" />
          <ion-label>More</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  </ion-page>
</template>

<script setup lang="ts">
import { IonIcon, IonLabel, IonPage, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs } from '@ionic/vue';
import { homeOutline, cubeOutline, layersOutline, ellipsisHorizontalOutline } from 'ionicons/icons';
</script>
