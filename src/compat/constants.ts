// Drop-in replacement for the two expo-constants fields this app reads
// (expoConfig.version, expoConfig.extra.eas.projectId), backed by
// react-native-device-info and the app's own package.json version.
import DeviceInfo from 'react-native-device-info';

const Constants = {
  expoConfig: {
    version: DeviceInfo.getVersion(),
    extra: {
      // No EAS project in a bare RN build — kept only so any remaining
      // read of this field doesn't throw. Push tokens now come from
      // Firebase (see src/lib/notifications.ts), not Expo's push service.
      eas: { projectId: undefined as string | undefined },
    },
  },
};

export default Constants;
