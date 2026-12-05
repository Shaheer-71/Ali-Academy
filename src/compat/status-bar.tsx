// Drop-in replacement for `expo-status-bar`'s <StatusBar style="..."/> API,
// backed by React Native's built-in StatusBar. Same call sites, same props.
import React from 'react';
import { StatusBar as RNStatusBar, StatusBarStyle } from 'react-native';

type ExpoStyle = 'auto' | 'inverted' | 'light' | 'dark';

function toBarStyle(style: ExpoStyle | undefined): StatusBarStyle {
  switch (style) {
    case 'light':
      return 'light-content';
    case 'dark':
      return 'dark-content';
    case 'inverted':
      return 'dark-content';
    default:
      return 'default';
  }
}

export function StatusBar({ style, backgroundColor }: { style?: ExpoStyle; backgroundColor?: string }) {
  return <RNStatusBar barStyle={toBarStyle(style)} backgroundColor={backgroundColor} />;
}
