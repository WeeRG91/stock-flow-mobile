<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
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
  IonButton,
  IonContent,
  IonHeader,
  IonPage,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  onIonViewWillLeave,
} from '@ionic/vue';
import { computed, onUnmounted, ref } from 'vue';

import { useAuthSession } from '../useAuthSession';

import { ApiError } from '@/infrastructure/http/ApiError';

const session = useAuthSession();

const email = ref('');
const password = ref('');
const errorMessage = ref('');

const pending = computed(() => session.state.value.status === 'authenticating');
const currentUser = session.user;

let visible = true;
let attempt = 0;

async function signIn(): Promise<void> {
  if (pending.value || currentUser.value) {
    return;
  }

  errorMessage.value = '';

  if (!email.value.trim() || !password.value) {
    errorMessage.value = 'Enter your email and password.';
    return;
  }

  const currentAttempt = ++attempt;

  try {
    await session.signIn({
      email: email.value,
      password: password.value,
    });
  } catch (error: unknown) {
    if (!visible || attempt !== currentAttempt) {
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
    if (visible && attempt === currentAttempt) {
      password.value = '';
    }
  }
}

function clearPageState(): void {
  visible = false;
  ++attempt;
  password.value = '';
  errorMessage.value = '';
}

onIonViewWillEnter(() => {
  visible = true;
});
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
