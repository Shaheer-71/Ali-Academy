// Drop-in replacement for `expo-navigation-bar`'s two call sites used in this
// app (setVisibilityAsync('hidden'|'visible') + setBehaviorAsync('overlay-swipe')),
// backed by react-native-system-navigation-bar. Android-only, same as the original.
import SystemNavigationBar from 'react-native-system-navigation-bar';

export async function setVisibilityAsync(visibility: 'visible' | 'hidden'): Promise<void> {
  if (visibility === 'hidden') {
    await SystemNavigationBar.immersive();
  } else {
    await SystemNavigationBar.navigationShow();
  }
}

// react-native-system-navigation-bar's immersive() already implies
// swipe-to-reveal behavior, so this is a no-op kept for call-site parity.
export async function setBehaviorAsync(_behavior: 'overlay-swipe' | 'inset-swipe' | 'inset-touch'): Promise<void> {
  return;
}
