<template>
  <section class="feature-unavailable">
    <h1>{{ heading }}</h1>
    <p class="feature-unavailable__status">Not available yet</p>
    <p class="feature-unavailable__description">{{ description }}</p>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  heading: string;
  description: string;
}>();
</script>

<style scoped>
.feature-unavailable {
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

.feature-unavailable__status {
  color: var(--ion-color-primary);
  font-weight: 600;
}

.feature-unavailable__description {
  margin-bottom: 0;
  color: var(--sf-text-muted);
  line-height: 1.6;
}
</style>
