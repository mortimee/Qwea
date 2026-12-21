import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.companyflow.app',
  appName: 'Company Flow',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
