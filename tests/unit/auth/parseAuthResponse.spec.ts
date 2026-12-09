import { describe, expect, test } from 'vitest';

import { parseAntiforgeryToken, parseCurrentUser, parseUserProfile } from '@/features/auth/parseAuthResponse';
import { ApiError } from '@/infrastructure/http/ApiError';

const profile = {
  id: '12345678-1234-1234-1234-123456789abc',
  email: 'person@example.invalid',
  displayName: 'Test Person',
  roles: ['Viewer'],
};

function expectInvalid(parse: () => unknown): void {
  expect(parse).toThrow(ApiError);
  expect(parse).toThrow('The server returned an unexpected response.');
  try {
    parse();
  } catch (error) {
    expect(error).toMatchObject({ failure: { kind: 'invalid-response' } });
  }
}

describe('authentication response validation', () => {
  test('accepts a CSRF token only with the configured header and drops extra fields', () => {
    expect(
      parseAntiforgeryToken({ requestToken: 'synthetic-token', headerName: 'X-CSRF-TOKEN', extra: 'ignored' }),
    ).toEqual({ requestToken: 'synthetic-token', headerName: 'X-CSRF-TOKEN' });
  });

  test.each([
    null,
    [],
    'invalid',
    {},
    { requestToken: '', headerName: 'X-CSRF-TOKEN' },
    { requestToken: '  ', headerName: 'X-CSRF-TOKEN' },
    { requestToken: 123, headerName: 'X-CSRF-TOKEN' },
    { requestToken: 'token', headerName: 'Authorization' },
    { requestToken: 'token', headerName: 'x-csrf-token' },
    { requestToken: 'token\rinjected', headerName: 'X-CSRF-TOKEN' },
    { requestToken: 'token\ninjected', headerName: 'X-CSRF-TOKEN' },
  ])('rejects malformed CSRF response %#', (value) => {
    expectInvalid(() => parseAntiforgeryToken(value));
  });

  test('copies the profile and roles without retaining unrelated response fields', () => {
    const parsed = parseUserProfile({ ...profile, unrelated: 'ignored' });
    expect(parsed).toEqual(profile);
    expect(parsed.roles).not.toBe(profile.roles);
    expect(parsed).not.toHaveProperty('unrelated');
  });

  test('accepts an uppercase GUID and empty role and capability lists', () => {
    const value = { ...profile, id: profile.id.toUpperCase(), roles: [], capabilities: [] };
    expect(parseCurrentUser(value)).toEqual(value);
  });

  test.each([
    null,
    [],
    42,
    {},
    { ...profile, id: 'not-a-guid' },
    { ...profile, id: '00000000-0000-0000-0000-000000000000' },
    { ...profile, id: null },
    { ...profile, email: '' },
    { ...profile, email: 123 },
    { ...profile, displayName: '  ' },
    { ...profile, roles: null },
    { ...profile, roles: 'Viewer' },
    { ...profile, roles: ['Viewer', 123] },
    { ...profile, roles: [''] },
  ])('rejects malformed user profile %#', (value) => {
    expectInvalid(() => parseUserProfile(value));
  });

  test('validates and copies current-user capabilities', () => {
    const capabilities = ['CatalogRead'];
    const parsed = parseCurrentUser({ ...profile, capabilities });
    expect(parsed).toEqual({ ...profile, capabilities });
    expect(parsed.capabilities).not.toBe(capabilities);
  });

  test.each([undefined, null, 'CatalogRead', [42], ['  ']])('rejects malformed capabilities %#', (capabilities) => {
    expectInvalid(() => parseCurrentUser({ ...profile, capabilities }));
  });

  test('rejects a malformed profile even when capabilities are valid', () => {
    expectInvalid(() => parseCurrentUser({ ...profile, id: 'invalid', capabilities: [] }));
  });
});
