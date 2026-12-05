/**
 * @format
 */
import 'react-native-url-polyfill/auto';
import 'react-native-gesture-handler';
import messaging from '@react-native-firebase/messaging';
import { getApps } from '@react-native-firebase/app';
import notifee, { EventType } from '@notifee/react-native';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// Registered at module scope (not inside a component) so Android can invoke
// these via a headless JS task even when the app isn't currently running —
// see src/lib/notifications.ts for the foreground/cold-start counterparts.
// Skipped when no Firebase config file is bundled (no [DEFAULT] app), so the
// app still boots — see isFirebaseReady() in src/lib/notifications.ts.
if (getApps().length > 0) {
  messaging().setBackgroundMessageHandler(async () => {});
}

notifee.onBackgroundEvent(async ({ type }) => {
  if (type === EventType.PRESS) {
    // Tap is also observed by notifee.getInitialNotification() the next
    // time JS boots, which is what actually drives the deep link.
  }
});

AppRegistry.registerComponent(appName, () => App);
