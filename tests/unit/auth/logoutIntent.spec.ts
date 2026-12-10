import { afterEach, describe, expect, test, vi } from 'vitest';

import { createLogoutIntent } from '@/features/auth/logoutIntent';

const markerKey = 'stock-flow.logout-pending';
const unrelatedKey = 'synthetic-unrelated-preference';

afterEach(() => {
  window.localStorage.removeItem(markerKey);
  window.localStorage.removeItem(unrelatedKey);
});

describe('logout intent', () => {
  test('does not access browser storage while constructing the adapter', () => {
    const getStorage = vi.fn(() => window.localStorage);
    createLogoutIntent(getStorage);
    expect(getStorage).not.toHaveBeenCalled();
  });

  test('retains pending sign-out across adapter recreation and clears it after reconciliation', () => {
    const first = createLogoutIntent(() => window.localStorage);
    expect(first.isPending()).toBe(false);
    first.markPending();
    const reopened = createLogoutIntent(() => window.localStorage);
    expect(reopened.isPending()).toBe(true);
    reopened.clear();
    expect(createLogoutIntent(() => window.localStorage).isPending()).toBe(false);
  });

  test('repeated mark and clear operations preserve unrelated data', () => {
    window.localStorage.setItem(unrelatedKey, 'synthetic-theme');
    const intent = createLogoutIntent(() => window.localStorage);
    intent.markPending();
    intent.markPending();
    expect(intent.isPending()).toBe(true);
    intent.clear();
    intent.clear();
    expect(intent.isPending()).toBe(false);
    expect(window.localStorage.getItem(unrelatedKey)).toBe('synthetic-theme');
  });

  test.each(['', '0', '1', 'unexpected'])(
    'treats an existing marker value %j as pending rather than restoring a session',
    (value) => {
      window.localStorage.setItem(markerKey, value);
      expect(createLogoutIntent(() => window.localStorage).isPending()).toBe(true);
    },
  );

  test('writes only a fixed non-sensitive marker', () => {
    const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
    createLogoutIntent(() => storage).markPending();
    expect(storage.setItem.mock.calls).toEqual([[markerKey, '1']]);
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  test.each(['isPending', 'markPending', 'clear'] as const)('propagates unavailable storage during %s', (operation) => {
    const error = new DOMException('Synthetic storage unavailable', 'SecurityError');
    const getStorage = vi.fn((): Storage => {
      throw error;
    });
    const intent = createLogoutIntent(getStorage);
    expect(() => intent[operation]()).toThrow(error);
    expect(getStorage).toHaveBeenCalledTimes(1);
  });

  test.each([
    { operation: 'isPending', method: 'getItem' },
    { operation: 'markPending', method: 'setItem' },
    { operation: 'clear', method: 'removeItem' },
  ] as const)('does not hide failure of $method', ({ operation, method }) => {
    const error = new Error('Synthetic storage method failure');
    const storage = { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() };
    storage[method].mockImplementation(() => {
      throw error;
    });
    const intent = createLogoutIntent(() => storage);
    expect(() => intent[operation]()).toThrow(error);
    expect(storage[method]).toHaveBeenCalledTimes(1);
  });
});
