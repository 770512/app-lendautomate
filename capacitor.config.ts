import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lendautomate.compliance',
  appName: 'LendAutomate Compliance',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    Camera: {
      permissions: ['camera', 'photos'],
    },
    Geolocation: {
      permissions: ['location'],
    },
    VoiceRecorder: {
      permissions: ['microphone'],
    },
    LocalNotifications: {
      permissions: ['notifications'],
    },
    BiometricAuth: {
      permissions: ['biometric'],
    },
    Filesystem: {
      permissions: ['storage'],
    },
  },
};

export default config;
