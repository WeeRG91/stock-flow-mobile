import { mergeConfig } from 'vite';

import appConfig from '../../vite.config.ts';

export default mergeConfig(appConfig, {
  cacheDir: 'node_modules/.vite-e2e',
  optimizeDeps: {
    include: ['vue-router', '@capacitor/app'],
  },
});
