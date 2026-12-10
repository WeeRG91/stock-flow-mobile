import type { Page, Route } from '@playwright/test';

export const profile = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
};
export const currentUser = { ...profile, capabilities: ['CatalogRead'] };
export const csrf = { requestToken: 'synthetic-browser-csrf', headerName: 'X-CSRF-TOKEN' };

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
};

export async function respond(route: Route, value: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(value) });
}

export interface AuthMock {
  readonly paths: string[];
  authenticated: boolean;
  onMe?: (route: Route) => Promise<void>;
  onLogin?: (route: Route) => Promise<void>;
  onLogout?: (route: Route) => Promise<void>;
}

// A synthetic protocol boundary, not a browser cookie implementation or live backend.
export async function installAuthMock(page: Page, authenticated = false): Promise<AuthMock> {
  const control: AuthMock = { paths: [], authenticated };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          ...corsHeaders,
          'Access-Control-Allow-Methods': 'GET,POST',
          'Access-Control-Allow-Headers': 'Accept,Content-Type,X-CSRF-TOKEN',
        },
      });
      return;
    }
    const path = new URL(request.url()).pathname;
    control.paths.push(path);
    if (path === '/api/auth/csrf') {
      await respond(route, csrf);
    } else if (path === '/api/auth/me') {
      if (control.onMe) await control.onMe(route);
      else await respond(route, control.authenticated ? currentUser : {}, control.authenticated ? 200 : 401);
    } else if (path === '/api/auth/login') {
      if (control.onLogin) await control.onLogin(route);
      else {
        control.authenticated = true;
        await respond(route, profile);
      }
    } else if (path === '/api/auth/logout') {
      if (control.onLogout) await control.onLogout(route);
      else {
        control.authenticated = false;
        await route.fulfill({ status: 204, headers: corsHeaders });
      }
    } else {
      await route.abort();
    }
  });
  return control;
}
