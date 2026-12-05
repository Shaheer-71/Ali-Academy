/**
 * Bare-RN equivalent of app/_layout.tsx's default export (RootLayout).
 * Font loading is gone because bare RN links Inter natively (see
 * ios/.../Info.plist UIAppFonts and android/app/src/main/assets/fonts) —
 * the fonts are available synchronously, unlike @expo-google-fonts' async
 * useFonts() gate.
 * @format
 */
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFrameworkReady } from '@/src/hooks/useFrameworkReady';
import { AuthProvider } from '@/src/contexts/AuthContext';
import { ThemeProvider } from '@/src/contexts/ThemeContext';
import { NotificationProvider } from '@/src/contexts/NotificationContext';
import { DialogProvider } from '@/src/contexts/DialogContext';
import '@/src/constants/TextScaling';
import RootNavigator from '@/src/navigation/RootNavigator';

export default function App() {
  useFrameworkReady();

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <NotificationProvider>
            <DialogProvider>
              <RootNavigator />
            </DialogProvider>
          </NotificationProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
