import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { csrf, currentUser, installAuthMock, profile, respond } from './support/authMock';

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}
async function fillLogin(page: Page): Promise<void> {
  await page.getByLabel('Email', { exact: true }).fill(profile.email);
  await page.getByLabel('Password', { exact: true }).fill(' synthetic password ');
}

for (const path of ['/', '/home', '/tabs/products', '/tabs/more']) {
  test(`redirects an anonymous visitor from ${path} without exposing tabs`, async ({ page }) => {
    const control = await installAuthMock(page);
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in to Stock Flow' })).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'back', exact: true })).toHaveCount(0);
    expect(control.paths).toEqual(['/api/auth/me']);
  });
}

test('validates an existing synthetic session before opening Home instead of the login form', async ({ page }) => {
  const control = await installAuthMock(page, true);
  await page.goto('/login');
  await expect(page).toHaveURL(/\/tabs\/home$/);
  await expect(page.getByRole('heading', { name: 'Welcome to Stock Flow Mobile' })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  expect(control.paths).toEqual(['/api/auth/me']);
});

test('shows checking while startup verification is pending without exposing protected content', async ({ page }) => {
  const control = await installAuthMock(page, true);
  const response = deferred();
  control.onMe = async (route) => {
    await response.promise;
    await respond(route, currentUser);
  };
  await page.goto('/tabs/more');
  await expect(page.getByRole('status')).toHaveText('Checking your session…');
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toHaveCount(0);
  response.resolve();
  await expect(page.getByRole('heading', { name: 'More options' })).toBeVisible();
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toBeVisible();
  expect(control.paths).toEqual(['/api/auth/me']);
});

test('native form validation blocks empty and malformed email submissions', async ({ page }) => {
  const control = await installAuthMock(page);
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
  expect(control.paths).toEqual(['/api/auth/me']);
});

test('waits for verified login me, preserves confirmation across outlet recreation and continues to Home', async ({
  page,
}) => {
  const control = await installAuthMock(page);
  const verified = deferred();
  control.onLogin = async (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers()['x-csrf-token']).toBe(csrf.requestToken);
    expect(route.request().postDataJSON()).toEqual({ email: profile.email, password: ' synthetic password ' });
    control.authenticated = true;
    await respond(route, profile);
  };
  control.onMe = async (route) => {
    if (!control.authenticated) await respond(route, {}, 401);
    else {
      await verified.promise;
      await respond(route, currentUser);
    }
  };
  await page.goto('/login');
  await fillLogin(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect.poll(() => control.paths.length).toBe(4);
  await expect(page.getByRole('status')).toHaveText('Signing in…');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Password', { exact: true })).toBeDisabled();
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toHaveCount(0);
  verified.resolve();
  await expect(page.getByRole('status')).toHaveText('Signed in as Test Person.');
  await expect(page).toHaveURL(/\/login$/);
  expect(control.paths).toEqual(['/api/auth/me', '/api/auth/csrf', '/api/auth/login', '/api/auth/me']);
  await page.getByRole('link', { name: 'Continue to Home', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/home$/);
  await expect(page.getByRole('heading', { name: 'Welcome to Stock Flow Mobile' })).toBeVisible();
});

test('shows rejected credentials without retry and clears the password', async ({ page }) => {
  const control = await installAuthMock(page);
  control.onLogin = (route) => respond(route, {}, 401);
  await page.goto('/login');
  await fillLogin(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Sign-in could not be verified. Check your credentials before trying again.',
  );
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  expect(control.paths).toEqual(['/api/auth/me', '/api/auth/csrf', '/api/auth/login']);
});

for (const outcome of ['unauthorized', 'different-user', 'malformed'] as const) {
  test(`does not claim login success when verification is ${outcome}`, async ({ page }) => {
    const control = await installAuthMock(page);
    control.onMe = async (route) => {
      if (!control.authenticated || outcome === 'unauthorized') await respond(route, {}, 401);
      else if (outcome === 'different-user')
        await respond(route, { ...currentUser, id: 'abcdefab-1234-1234-1234-123456789abc' });
      else await respond(route, { ...currentUser, capabilities: null });
    };
    await page.goto('/login');
    await fillLogin(page);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Continue to Home', exact: true })).toHaveCount(0);
    await expect(page.getByRole('tab')).toHaveCount(0);
    if (outcome === 'unauthorized') await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
    else await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  });
}

test('failed CSRF transport replaces the form with recovery and a later check returns an empty form', async ({
  page,
}) => {
  const control = await installAuthMock(page);
  await page.route('**/api/auth/csrf', async (route) => {
    control.paths.push('/api/auth/csrf');
    await route.abort('failed');
  });
  await page.goto('/login');
  await fillLogin(page);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Sign-in could not be verified. Check your session before continuing.',
  );
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  expect(control.paths).toEqual(['/api/auth/me', '/api/auth/csrf']);
  await page.getByRole('button', { name: 'Retry session check', exact: true }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

test('startup network failure never exposes a login form or protected page before explicit recovery', async ({
  page,
}) => {
  const control = await installAuthMock(page);
  control.onMe = (route) => route.abort('failed');
  await page.goto('/tabs/inventory');
  await expect(page.getByRole('alert')).toHaveText('Unable to verify your session. Please try again.');
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  control.onMe = undefined;
  await page.getByRole('button', { name: 'Retry session check', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to Stock Flow' })).toBeVisible();
  expect(control.paths).toEqual(['/api/auth/me', '/api/auth/me']);
});

test('logout removes cached identity and protected tabs, including after browser Back', async ({ page }) => {
  const control = await installAuthMock(page, true);
  const completeLogout = deferred();
  control.onLogout = async (route) => {
    expect(route.request().headers()['x-csrf-token']).toBe(csrf.requestToken);
    await completeLogout.promise;
    control.authenticated = false;
    await respond(route, undefined, 204);
  };
  await page.goto('/tabs/home');
  await page.getByRole('tab', { name: 'Products', exact: true }).click();
  await page.getByRole('tab', { name: 'More', exact: true }).click();
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Signing out…');
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toHaveCount(0);
  completeLogout.resolve();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  await page.goBack();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toHaveCount(0);
  expect(control.paths.filter((path) => path === '/api/auth/logout')).toHaveLength(1);
});

test('pending remote logout survives reopening and blocks me until explicit reconciliation', async ({ page }) => {
  const control = await installAuthMock(page, true);
  control.onLogout = (route) => route.abort('failed');
  await page.goto('/tabs/more');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Remote sign-out could not be confirmed. Please retry sign-out.');
  expect(await page.evaluate(() => localStorage.getItem('stock-flow.logout-pending'))).toBe('1');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Remote sign-out has not been confirmed.');
  await expect(page.getByRole('button', { name: 'Retry session check', exact: true })).toHaveCount(0);
  await expect(page.getByRole('tab')).toHaveCount(0);
  expect(control.paths.filter((path) => path === '/api/auth/me')).toHaveLength(1);
  control.onLogout = undefined;
  await page.getByRole('button', { name: 'Retry sign-out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to Stock Flow' })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('stock-flow.logout-pending'))).toBeNull();
});

test('reopening validates the synthetic existing session again instead of trusting an old profile', async ({
  page,
}) => {
  const control = await installAuthMock(page, true);
  await page.goto('/tabs/more');
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toBeVisible();
  control.authenticated = false;
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to Stock Flow' })).toBeVisible();
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toHaveCount(0);
  expect(control.paths).toEqual(['/api/auth/me', '/api/auth/me']);
});

test('logout401 reconciles an already rejected credential without retaining identity', async ({ page }) => {
  const control = await installAuthMock(page, true);
  control.onLogout = async (route) => {
    control.authenticated = false;
    await respond(route, {}, 401);
  };
  await page.goto('/tabs/more');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to Stock Flow' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('stock-flow.logout-pending'))).toBeNull();
});

test('login controls fit narrow and wider mobile layouts', async ({ page }) => {
  await installAuthMock(page);
  await page.goto('/login');
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 800 });
    for (const label of ['Email', 'Password']) {
      const input = page.getByLabel(label, { exact: true });
      await expect(input).toBeVisible();
      const bounds = await input.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test('foreground validation removes protected content while checking and after session rejection', async ({ page }) => {
  const control = await installAuthMock(page, true);
  await page.goto('/tabs/more');
  await expect(page.getByText('Signed in as Test Person.', { exact: true })).toBeVisible();
  const release = deferred();
  control.onMe = async (route) => {
    await release.promise;
    await respond(route, {}, 401);
  };
  try {
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByRole('status')).toHaveText('Checking your session…');
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByText('Signed in as Test Person.', { exact: true })).toHaveCount(0);
    release.resolve();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in to Stock Flow' })).toBeVisible();
    expect(control.paths.filter((path) => path === '/api/auth/me')).toHaveLength(2);
  } finally {
    release.resolve();
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden');
    });
  }
});
