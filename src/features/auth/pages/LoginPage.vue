<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button default-href="/tabs/more" />
        </ion-buttons>
        <ion-title>Sign in</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <section class="login-panel">
        <h1>Sign in to Stock Flow</h1>

        <div v-if="currentUser">
          <p role="status">Signed in as {{ currentUser.displayName }}.</p>
          <ion-button router-link="/tabs/home" router-direction="root"> Continue to Home </ion-button>
        </div>

        <form v-else :aria-busy="pending" @submit.prevent="signIn">
          <label for="login-email">Email</label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            autocomplete="username"
            autocapitalize="none"
            :spellcheck="false"
            maxlength="256"
            required
            :disabled="pending"
          />

          <label for="login-password">Password</label>
          <input
            id="login-password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            :disabled="pending"
          />

          <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
          <p v-if="pending" role="status">Signing in…</p>

          <ion-button type="submit" :disabled="pending"> Sign in </ion-button>
        </form>
      </section>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonPage,
  IonTitle,
  IonToolbar,
  onIonViewWillLeave,
} from '@ionic/vue';
import { onUnmounted, ref } from 'vue';

import { authApi } from '../api';
import type { CurrentUser } from '../contracts';

import { ApiError } from '@/infrastructure/http/ApiError';

const email = ref('');
const password = ref('');
const pending = ref(false);
const errorMessage = ref('');
const currentUser = ref<CurrentUser | null>(null);

let activeRequest: AbortController | undefined;

async function signIn(): Promise<void> {
  if (pending.value || currentUser.value) {
    return;
  }

  errorMessage.value = '';

  if (!email.value.trim() || !password.value) {
    errorMessage.value = 'Enter your email and password.';
    return;
  }

  const controller = new AbortController();
  activeRequest = controller;
  pending.value = true;

  try {
    const user = await authApi.signIn({ email: email.value, password: password.value }, controller.signal);

    if (activeRequest === controller && !controller.signal.aborted) {
      currentUser.value = user;
    }
  } catch (error: unknown) {
    if (activeRequest !== controller || controller.signal.aborted) {
      return;
    }

    if (error instanceof ApiError) {
      errorMessage.value =
        error.failure.kind === 'http' && error.failure.status === 401
          ? 'Sign-in could not be verified. Check your credentials before trying again.'
          : error.message;
    } else {
      errorMessage.value = 'Sign-in could not be completed.';
    }
  } finally {
    if (activeRequest === controller) {
      password.value = '';
      pending.value = false;
      activeRequest = undefined;
    }
  }
}

function clearPageState(): void {
  activeRequest?.abort();
  activeRequest = undefined;
  password.value = '';
  pending.value = false;
  errorMessage.value = '';
  currentUser.value = null;
}

onIonViewWillLeave(clearPageState);
onUnmounted(clearPageState);
</script>

<style scoped>
.login-panel {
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

label {
  display: block;
  margin: 1rem 0 0.5rem;
}

input {
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 0.75rem;
  border: 1px solid var(--sf-border);
  border-radius: 0.5rem;
  background: var(--sf-surface);
  color: inherit;
  font: inherit;
}

ion-button {
  margin-top: 1rem;
}
</style>
