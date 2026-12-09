import type { Page, Route } from '@playwright/test';
import { expect, test } from '@playwright/test';

const profile = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
};
const currentUser = { ...profile, capabilities: ['CatalogRead'] };
const csrf = { requestToken: 'synthetic-browser-csrf', headerName: 'X-CSRF-TOKEN' };

async function respond(route: Route, value: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: {
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true',
    },
    body: JSON.stringify(value),
  });
}

async function fillLogin(page: Page): Promise<void> {
  await page.getByLabel('Email', { exact: true }).fill('person@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill(' synthetic password ');
}

test.beforeEach(async ({ page }) => {
  // Intercept every API origin so these tests cannot call the development backend.
  await page.route('**/api/**', (route) => route.abort());
});

test('opens sign-in from More and clears the password on Back and re-entry', async ({ page }) => {
  await page.goto('/tabs/more');
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to Stock Flow' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'More', exact: true })).not.toBeVisible();
  await fillLogin(page);
  await page.getByRole('button', { name: 'back', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/more$/);
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
});

test('direct login entry has a working fallback Back destination', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'back', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/more$/);
  await expect(page.getByRole('heading', { name: 'More options' })).toBeVisible();
});

test('native form validation blocks empty and malformed email submissions', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/**', async (route) => {
    requests += 1;
    await route.abort();
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByLabel('Email', { exact: true })).toBeFocused();
  await page.getByLabel('Email', { exact: true }).fill('invalid-email');
  await page.getByLabel('Password', { exact: true }).fill('synthetic');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  expect(
    await page
      .getByLabel('Email', { exact: true })
      .evaluate((element: HTMLInputElement) => element.validity.typeMismatch),
  ).toBe(true);
  expect(requests).toBe(0);
});

test('waits for verified me before showing success and continues to Home', async ({ page }) => {
  const paths: string[] = [];
  let releaseMe: (() => void) | undefined;
  const holdMe = new Promise<void>((resolve) => {
    releaseMe = resolve;
  });
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    paths.push(path);
    if (path === '/api/auth/csrf') {
      await respond(route, csrf);
    } else if (path === '/api/auth/login') {
      expect(request.method()).toBe('POST');
      expect(request.headers()['x-csrf-token']).toBe(csrf.requestToken);
      expect(request.postDataJSON()).toEqual({ email: profile.email, password: ' synthetic password ' });
      await respond(route, profile);
    } else if (path === '/api/auth/me') {
      await holdMe;
      await respond(route, currentUser);
    } else {
      await route.abort();
    }
  });
  await page.goto('/login');
  await fillLogin(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect.poll(() => paths.length).toBe(3);
  await expect(page.getByRole('status')).toHaveText('Signing in…');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Password', { exact: true })).toBeDisabled();
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).not.toBeVisible();
  releaseMe?.();
  await expect(page.getByRole('status')).toHaveText('Signed in as Test Person.');
  expect(paths).toEqual(['/api/auth/csrf', '/api/auth/login', '/api/auth/me']);
  await page.getByRole('link', { name: 'Continue to Home', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/home$/);
  await expect(page.getByRole('heading', { name: 'Welcome to Stock Flow Mobile' })).toBeVisible();
});

test('shows login rejection without retry or me request and clears the password', async ({ page }) => {
  const paths: string[] = [];
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    paths.push(path);
    await respond(route, path.endsWith('/csrf') ? csrf : {}, path.endsWith('/csrf') ? 200 : 401);
  });
  await page.goto('/login');
  await fillLogin(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Sign-in could not be verified. Check your credentials before trying again.',
  );
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  expect(paths).toEqual(['/api/auth/csrf', '/api/auth/login']);
});

for (const outcome of ['unauthorized', 'different-user', 'malformed'] as const) {
  test(`does not claim success when me is ${outcome}`, async ({ page }) => {
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/csrf')) {
        await respond(route, csrf);
      } else if (path.endsWith('/login')) {
        await respond(route, profile);
      } else if (outcome === 'unauthorized') {
        await respond(route, {}, 401);
      } else if (outcome === 'different-user') {
        await respond(route, { ...currentUser, id: 'abcdefab-1234-1234-1234-123456789abc' });
      } else {
        await respond(route, { ...currentUser, capabilities: null });
      }
    });
    await page.goto('/login');
    await fillLogin(page);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Continue to Home', exact: true })).not.toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  });
}

test('shows a network failure without attempting login', async ({ page }) => {
  const paths: string[] = [];
  await page.route('**/api/**', async (route) => {
    paths.push(new URL(route.request().url()).pathname);
    await route.abort('failed');
  });
  await page.goto('/login');
  await fillLogin(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Unable to reach the server.');
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  expect(paths).toEqual(['/api/auth/csrf']);
});
