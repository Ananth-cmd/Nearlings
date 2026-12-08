import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.nearlings',
  appName: 'Nearlings',
  webDir: 'dist',
  backgroundColor: '#FFF7EC',
  android: { allowMixedContent: false },
};

export default config;
