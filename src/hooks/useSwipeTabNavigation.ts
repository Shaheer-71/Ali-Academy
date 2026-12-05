// Swipe left/right to move between the primary bottom-nav tabs (Home,
// Profile, Settings) — the only screens where the floating nav is shown.
// Spread the returned handlers onto each screen's outer container.
import { useRef } from 'react';
import { PanResponder } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { PRIMARY_TAB_ORDER } from '@/src/components/common/FloatingBottomNav';

const SWIPE_THRESHOLD = 50;
const DIRECTION_LOCK_RATIO = 1.5; // horizontal motion must dominate vertical to claim the gesture

export function useSwipeTabNavigation() {
  const navigation = useNavigation();
  const route = useRoute();

  return useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * DIRECTION_LOCK_RATIO,
      onPanResponderRelease: (_, gesture) => {
        if (Math.abs(gesture.dx) < SWIPE_THRESHOLD) return;
        if (Math.abs(gesture.dx) < Math.abs(gesture.dy) * DIRECTION_LOCK_RATIO) return;

        const currentIndex = PRIMARY_TAB_ORDER.indexOf(route.name);
        if (currentIndex === -1) return;

        const nextIndex = gesture.dx < 0 ? currentIndex + 1 : currentIndex - 1;
        if (nextIndex < 0 || nextIndex >= PRIMARY_TAB_ORDER.length) return;

        navigation.navigate(PRIMARY_TAB_ORDER[nextIndex] as never);
      },
    })
  ).current.panHandlers;
}
