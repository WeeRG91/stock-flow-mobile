type LogoutStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface LogoutIntent {
  isPending: () => boolean;
  markPending: () => void;
  clear: () => void;
}

const storageKey = 'stock-flow.logout-pending';

export function createLogoutIntent(getStorage: () => LogoutStorage): LogoutIntent {
  return {
    isPending(): boolean {
      return getStorage().getItem(storageKey) !== null;
    },
    markPending(): void {
      getStorage().setItem(storageKey, '1');
    },
    clear(): void {
      getStorage().removeItem(storageKey);
    },
  };
}
