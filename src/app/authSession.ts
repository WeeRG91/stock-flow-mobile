import { authApi } from '@/features/auth/api';
import { createLogoutIntent } from '@/features/auth/logoutIntent';
import { createAuthSession } from '@/features/auth/session';

export const authSession = createAuthSession(
  authApi,
  createLogoutIntent(() => window.localStorage),
);
