import type { AntiforgeryTokenResponse, CurrentUser, UserProfile } from './contracts';

import { ApiError } from '@/infrastructure/http/ApiError';

function invalidResponse(): never {
  throw new ApiError({ kind: 'invalid-response' });
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return invalidResponse();
  }

  return value as Record<string, unknown>;
}

function asNonEmptyString(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return invalidResponse();
  }

  return value;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return invalidResponse();
  }

  return value.map(asNonEmptyString);
}

export function parseAntiforgeryToken(value: unknown): AntiforgeryTokenResponse {
  const record = asRecord(value);
  const requestToken = asNonEmptyString(record.requestToken);

  if (record.headerName !== 'X-CSRF-TOKEN' || /[\r\n]/.test(requestToken)) {
    return invalidResponse();
  }

  return { requestToken, headerName: 'X-CSRF-TOKEN' };
}

export function parseUserProfile(value: unknown): UserProfile {
  const record = asRecord(value);
  const id = asNonEmptyString(record.id);

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
    id === '00000000-0000-0000-0000-000000000000'
  ) {
    return invalidResponse();
  }

  return {
    id,
    email: asNonEmptyString(record.email),
    displayName: asNonEmptyString(record.displayName),
    roles: asStringArray(record.roles),
  };
}

export function parseCurrentUser(value: unknown): CurrentUser {
  const record = asRecord(value);

  return {
    ...parseUserProfile(record),
    capabilities: asStringArray(record.capabilities),
  };
}
