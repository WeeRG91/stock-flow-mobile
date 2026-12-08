import { createApiConfig } from './apiConfig';

export const apiConfig = createApiConfig(import.meta.env.VITE_API_BASE_URL);
