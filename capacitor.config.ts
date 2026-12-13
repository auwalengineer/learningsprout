import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.learningsprout.phonicssprout',
  appName: 'PhonicsSprout',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
