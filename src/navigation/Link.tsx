// Minimal drop-in for expo-router's <Link href="...">, used only by the
// not-found screen. Renders its children pressable and routes through the
// same router shim as everything else.
import React from 'react';
import { TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { router } from './router';

export function Link({
  href,
  style,
  children,
}: {
  href: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <TouchableOpacity style={style} onPress={() => router.push(href)}>
      {children}
    </TouchableOpacity>
  );
}
