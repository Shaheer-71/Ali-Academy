// Drop-in replacement for expo-router's router/useRouter/useSegments API,
// backed by React Navigation. The rest of the app calls router.push('/path'),
// router.replace('/path'), router.navigate('/path') and useSegments() exactly
// as it did under expo-router — only this file knows about React Navigation.
import { useEffect, useState } from 'react';
import { createNavigationContainerRef, CommonActions, StackActions } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

// Root-stack screens that live outside the (auth)/(student)/(teacher) groups,
// keyed by their original expo-router leaf path.
// Every root-stack screen (RootNavigator.tsx) the app reaches by an old path
// must be listed here, or navigation fails with "not handled by any navigator".
export const ROOT_SCREENS: Record<string, string> = {
  'fee': 'Fee',
  'fee-status': 'FeeStatus',
  'notifications': 'Notifications',
  'activate-users': 'ActivateUsers',
  'change-password': 'ChangePassword',
};

// Reverse lookup (root screen name -> original path name), plus the root
// screens that share a name with a tab screen.
export const ROOT_SCREEN_KEYS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(ROOT_SCREENS).map(([path, name]) => [name, path])),
  Settings: 'settings',
  Students: 'students',
  Profile: 'profile',
};

// Nested-group navigators, keyed by the expo-router group folder name.
const GROUP_NAVIGATORS: Record<string, string> = {
  auth: 'Auth',
  student: 'StudentTabs',
  teacher: 'TeacherTabs',
};

// Bare-segment screen names that don't match their nested screen's actual
// name 1:1 — SignIn/SignUp are PascalCase inside AuthNavigator (unlike tab
// screens, which are registered lowercase to match their file names), so a
// bare router.push('/sign-up') needs the same alias the (auth) group path
// already applies.
const BARE_SEGMENT_ALIASES: Record<string, string> = {
  'sign-in': 'SignIn',
  'sign-up': 'SignUp',
};

function parseGroupPath(path: string): { group: string; rest: string | undefined } | null {
  const match = path.match(/^\/\(([a-z]+)\)(?:\/(.+))?$/);
  if (!match) return null;
  return { group: match[1], rest: match[2] };
}

// createNavigationContainerRef() only exposes navigate/goBack/dispatch/etc —
// there's no push or replace method on it, so those actions have to go
// through dispatch() with the matching action creator.
function buildAction(action: 'navigate' | 'push' | 'replace', name: string, params?: object) {
  if (action === 'navigate') return CommonActions.navigate({ name, params });
  if (action === 'push') return StackActions.push(name, params);
  return StackActions.replace(name, params);
}

function dispatch(action: 'navigate' | 'push' | 'replace', path: string) {
  if (!navigationRef.isReady()) return;

  const grouped = parseGroupPath(path);
  if (grouped) {
    const navigatorName = GROUP_NAVIGATORS[grouped.group];
    if (!navigatorName) return;

    if (!grouped.rest) {
      navigationRef.dispatch(buildAction(action, navigatorName));
      return;
    }

    const screen = grouped.group === 'auth'
      ? (grouped.rest === 'sign-in' ? 'SignIn' : grouped.rest === 'sign-up' ? 'SignUp' : grouped.rest)
      : grouped.rest; // tab screen names match the original file names 1:1

    navigationRef.dispatch(buildAction(action, navigatorName, { screen }));
    return;
  }

  const seg = path.replace(/^\//, '');
  const rootScreen = ROOT_SCREENS[seg];
  if (rootScreen) {
    navigationRef.dispatch(buildAction(action, rootScreen));
    return;
  }

  // Bare segment (e.g. '/attendance', '/sign-up', '/students') — these are
  // tab screens nested inside the active role's Tabs navigator, not root
  // Stack screens. Only CommonActions.navigate bubbles down into nested
  // navigators to find them; StackActions.push/replace only look at the
  // navigator they're dispatched to (the root Stack here) and fail with
  // "not handled by any navigator". Push/replace don't have real stack
  // semantics for a tab switch anyway, so navigate for all three actions.
  navigationRef.dispatch(CommonActions.navigate({ name: BARE_SEGMENT_ALIASES[seg] ?? seg }));
}

export const router = {
  push: (path: string) => dispatch('push', path),
  replace: (path: string) => dispatch('replace', path),
  navigate: (path: string) => dispatch('navigate', path),
  back: () => {
    if (navigationRef.isReady() && navigationRef.canGoBack()) {
      navigationRef.goBack();
    }
  },
};

export function useRouter() {
  return router;
}

// Mirrors expo-router's useSegments()[0] usage: just the top-level segment
// name of whichever root-stack screen is currently focused.
export function useSegments(): string[] {
  const [segment, setSegment] = useState<string | undefined>(
    navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined,
  );

  useEffect(() => {
    if (!navigationRef.isReady()) return;
    const unsubscribe = navigationRef.addListener('state', () => {
      setSegment(navigationRef.getCurrentRoute()?.name);
    });
    return unsubscribe;
  }, []);

  if (!segment) return [];

  const REVERSE_GROUP: Record<string, string> = { Auth: '(auth)', StudentTabs: '(student)', TeacherTabs: '(teacher)' };
  return [REVERSE_GROUP[segment] ?? segment];
}
