// Bare-RN equivalent of app/_layout.tsx's RootLayoutNav. Same splash timing,
// same auth/role gating, same notification deep-link routing — the only
// structural change is *how* the gating happens: expo-router always mounted
// every group and redirected via a segments effect, while React Navigation
// conditionally mounts only the screens the current auth state allows for
// (the documented React Navigation auth-flow pattern). Same screens, same
// guards, same end result.
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, LogBox } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as NavigationBar from '@/src/compat/navigation-bar';
import { StatusBar } from '@/src/compat/status-bar';
import { navigationRef, router } from './router';
import { useAuth } from '@/src/contexts/AuthContext';
import { AppSplashScreen } from '@/src/components/common/AppSplashScreen';
import {
  registerDeviceForNotifications,
  setupNotificationHandlers,
  subscribeToNotificationTaps,
  pendingNavigation,
  type TappedNotification,
} from '@/src/lib/notifications';

import AuthNavigator from './AuthNavigator';
import StudentTabsNavigator from './StudentTabsNavigator';
import TeacherTabsNavigator from './TeacherTabsNavigator';
import SettingsScreen from '@/src/screens/SettingsScreen';
import FeeScreen from '@/src/screens/FeeScreen';
import NotificationScreen from '@/src/screens/NotificationScreen';
import StudentsScreen from '@/src/screens/StudentsScreen';
import StudentFeeScreen from '@/src/screens/StudentFeeScreen';
import ActivateUsersScreen from '@/src/screens/ActivateUsersScreen';
import ChangePasswordScreen from '@/src/screens/ChangePasswordScreen';
import ProfileScreen from '@/src/screens/ProfileScreen';
import AnalyticsClassScreen from '@/src/screens/AnalyticsClassScreen';
import AnalyticsStudentScreen from '@/src/screens/AnalyticsStudentScreen';
import NotFoundScreen from '@/src/screens/NotFoundScreen';

LogBox.ignoreLogs([
  'expo-notifications: Android Push notifications',
]);

const SPLASH_MIN_MS = 3000;

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  const { user, profile, loading } = useAuth();

  const [splashVisible, setSplashVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setSplashVisible(false), SPLASH_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    setupNotificationHandlers();
  }, []);

  const handledNotificationId = useRef<string | null>(null);

  const loadingRef = useRef(loading);
  const userRef = useRef(user);
  const profileRef = useRef(profile);
  loadingRef.current = loading;
  userRef.current = user;
  profileRef.current = profile;

  const handleNotifData = useRef((notifId: string, data: Record<string, any>, source: string) => {
    console.log(`[DEEPLINK][${source}] handleNotifData called`);
    console.log(`[DEEPLINK][${source}]   notifId =`, notifId);
    console.log(`[DEEPLINK][${source}]   data =`, JSON.stringify(data));
    console.log(`[DEEPLINK][${source}]   already handled =`, handledNotificationId.current === notifId);
    console.log(`[DEEPLINK][${source}]   loading =`, loadingRef.current, '| user =', !!userRef.current, '| role =', profileRef.current?.role);

    if (handledNotificationId.current === notifId) return;
    if (loadingRef.current) {
      console.log(`[DEEPLINK][${source}] Auth still loading — skipping (AppState will retry)`);
      return;
    }
    if (!userRef.current || !profileRef.current) {
      console.log(`[DEEPLINK][${source}] No auth — skipping`);
      return;
    }
    if (!data?.type) {
      handledNotificationId.current = notifId;
      return;
    }

    handledNotificationId.current = notifId;
    const { type, assignmentId } = data;
    console.log(`[DEEPLINK][${source}] Processing type =`, type, '| assignmentId =', assignmentId);

    const FEE_TYPES = ['fee_reminder', 'fee_paid', 'fee'];
    if (FEE_TYPES.includes(type)) {
      console.log(`[DEEPLINK][${source}] → /fee-status`);
      router.push('/fee-status');
      return;
    }

    if (type === 'assignment_added') {
      if (profileRef.current.role === 'student') {
        console.log(`[DEEPLINK][${source}] → dairy, assignmentId =`, assignmentId);
        if (assignmentId) pendingNavigation.diaryAssignmentId = assignmentId;
        setTimeout(() => {
          console.log(`[DEEPLINK][${source}] Calling router.navigate to dairy`);
          router.navigate('/(student)/dairy');
        }, 300);
      } else {
        console.log(`[DEEPLINK][${source}] Not a student — skipping`);
      }
      return;
    }

    const { lectureId } = data;
    if (type === 'lecture_added') {
      const role = profileRef.current.role;
      if (lectureId) pendingNavigation.lectureId = lectureId;
      setTimeout(() => {
        if (role === 'student') {
          router.navigate('/(student)/lectures');
        } else {
          router.navigate('/(teacher)/lectures');
        }
      }, 300);
      return;
    }

    if (type === 'timetable_added') {
      const role = profileRef.current.role;
      pendingNavigation.timetableEntry = true;
      setTimeout(() => {
        if (role === 'student') {
          router.navigate('/(student)/timetable');
        } else {
          router.navigate('/(teacher)/timetable');
        }
      }, 300);
      return;
    }

    if (type === 'quiz_added') {
      const role = profileRef.current.role;
      const { quizId } = data;
      if (quizId) pendingNavigation.quizId = quizId;
      setTimeout(() => {
        if (role === 'student') {
          router.navigate('/(student)/exams');
        } else {
          router.navigate('/(teacher)/exams');
        }
      }, 300);
      return;
    }

    if (type === 'quiz_marked') {
      const { resultId } = data;
      if (resultId) pendingNavigation.quizMarkedResultId = resultId;
      setTimeout(() => {
        router.navigate('/(student)/exams');
      }, 300);
      return;
    }

    if (type === 'attendance_alert') {
      const role = profileRef.current.role;
      setTimeout(() => {
        if (role === 'student') {
          router.navigate('/(student)/attendance');
        } else {
          router.navigate('/(teacher)/attendance');
        }
      }, 300);
      return;
    }
  });

  // Notification-tap deep links: covers foreground tap, background→foreground
  // tap and cold-start-via-tap in one subscription (see notifications.ts).
  useEffect(() => {
    const unsubscribe = subscribeToNotificationTaps((n: TappedNotification) => {
      handleNotifData.current(n.id, n.data, 'tap');
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-hide the Android nav bar whenever the app returns to foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      if (Platform.OS === 'android') {
        NavigationBar.setVisibilityAsync('hidden');
        NavigationBar.setBehaviorAsync('overlay-swipe');
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (loading || !user?.id) return;
    registerDeviceForNotifications(user.id);
  }, [user?.id, loading]);

  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setVisibilityAsync('hidden');
      NavigationBar.setBehaviorAsync('overlay-swipe');
    }
  }, []);

  const isAuthenticated = !!user && !!profile;
  const isTeacher = profile?.role === 'teacher' || profile?.role === 'superadmin';

  return (
    <>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {!isAuthenticated ? (
            <Stack.Screen name="Auth" component={AuthNavigator} />
          ) : (
            <>
              {isTeacher ? (
                <Stack.Screen name="TeacherTabs" component={TeacherTabsNavigator} />
              ) : (
                <Stack.Screen name="StudentTabs" component={StudentTabsNavigator} />
              )}
              <Stack.Screen name="Settings" component={SettingsScreen} />
              <Stack.Screen name="Fee" component={FeeScreen} />
              <Stack.Screen name="Notifications" component={NotificationScreen} />
              <Stack.Screen name="Students" component={StudentsScreen} />
              <Stack.Screen name="FeeStatus" component={StudentFeeScreen} />
              <Stack.Screen name="ActivateUsers" component={ActivateUsersScreen} />
              <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
              <Stack.Screen
                name="AnalyticsClass"
                component={AnalyticsClassScreen}
                options={{ animation: 'slide_from_right' }}
              />
              <Stack.Screen
                name="AnalyticsStudent"
                component={AnalyticsStudentScreen}
                options={{ animation: 'slide_from_right' }}
              />
            </>
          )}
          <Stack.Screen name="NotFound" component={NotFoundScreen} />
        </Stack.Navigator>
      </NavigationContainer>

      <AppSplashScreen visible={splashVisible || loading} />
      <StatusBar style="auto" />
    </>
  );
}
