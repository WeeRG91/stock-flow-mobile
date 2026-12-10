import { authSession } from './authSession';

import { createAuthenticatedClient } from '@/features/auth/createAuthenticatedClient';
import { apiClient } from '@/infrastructure/http/apiClient';

export const authenticatedApiClient = createAuthenticatedClient(apiClient, authSession);
