import { apiConfig } from './configuredApi';
import { createHttpClient } from './createHttpClient';

export const apiClient = createHttpClient(apiConfig);
