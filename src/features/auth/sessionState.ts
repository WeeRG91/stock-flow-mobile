import type { CurrentUser } from './contracts';

export type SessionState =
  | { readonly status: 'uninitialized' }
  | { readonly status: 'checking' }
  | { readonly status: 'unauthenticated' }
  | { readonly status: 'authenticating' }
  | {
      readonly status: 'authenticated';
      readonly user: CurrentUser;
    }
  | { readonly status: 'signing-out' }
  | {
      readonly status: 'logout-pending';
      readonly message: string;
    }
  | {
      readonly status: 'unavailable';
      readonly message: string;
    };
