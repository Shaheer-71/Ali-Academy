// Bare-RN equivalent of app/(teacher)/_layout.tsx.
// The auth/role redirect that used to live here now happens once, in
// RootNavigator, which only mounts this navigator for an authenticated
// teacher/superadmin — so it can never render for anyone else.
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as NavigationBar from '@/src/compat/navigation-bar';
import {
  House as Home,
  ClipboardCheck,
  BookOpen,
  BarChart3,
  Calendar,
  GraduationCap,
  NotepadText,
} from 'lucide-react-native';
import FloatingBottomNav from '@/src/components/common/FloatingBottomNav';
import { tabSlideTransition } from '@/src/utils/tabTransitions';
import HomeScreen from '@/src/screens/HomeScreen';
import AttendanceScreen from '@/src/screens/AttendanceScreen';
import ExamsScreen from '@/src/screens/ExamsScreen';
import TimetableScreen from '@/src/screens/TimetableScreen';
import LecturesScreen from '@/src/screens/LecturesScreen';
import DiaryScreen from '@/src/screens/DiaryScreen';
import AnalyticsScreen from '@/src/screens/AnalyticsScreen';
import StudentsScreen from '@/src/screens/StudentsScreen';
import ProfileScreen from '@/src/screens/ProfileScreen';
import SettingsScreen from '@/src/screens/SettingsScreen';

const Tabs = createBottomTabNavigator();

export default function TeacherTabsNavigator() {
  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setVisibilityAsync('hidden');
      NavigationBar.setBehaviorAsync('overlay-swipe');
    }
  }, []);

  return (
    <Tabs.Navigator
      tabBar={(props) => <FloatingBottomNav {...props} />}
      screenOptions={{
        headerShown: false,
        ...tabSlideTransition,
      }}>

      <Tabs.Screen
        name="index"
        component={HomeScreen}
        options={{
          title: 'Home',
          tabBarIcon: ({ size, color }) => <Home size={size} color={color} />,
        }}
      />

      <Tabs.Screen
        name="attendance"
        component={AttendanceScreen}
        options={{
          title: 'Attendance',
          tabBarIcon: ({ size, color }) => <ClipboardCheck size={size} color={color} />,
        }}
      />

      <Tabs.Screen
        name="exams"
        component={ExamsScreen}
        options={{
          title: 'Exams',
          tabBarIcon: ({ size, color }) => <GraduationCap size={size} color={color} />,
        }}
      />

      <Tabs.Screen
        name="timetable"
        component={TimetableScreen}
        options={{
          title: 'Timetable',
          tabBarIcon: ({ size, color }) => <Calendar size={size} color={color} />,
        }}
      />

      <Tabs.Screen
        name="lectures"
        component={LecturesScreen}
        options={{
          title: 'Lectures',
          tabBarIcon: ({ size, color }) => <BookOpen size={size} color={color} />,
        }}
      />

      <Tabs.Screen
        name="dairy"
        component={DiaryScreen}
        options={{
          title: 'Diary',
          tabBarIcon: ({ size, color }) => <NotepadText size={size} color={color} />,
        }}
      />

      <Tabs.Screen
        name="analytics"
        component={AnalyticsScreen}
        options={{
          title: 'Analytics',
          tabBarIcon: ({ size, color }) => <BarChart3 size={size} color={color} />,
        }}
      />

      <Tabs.Screen name="students" component={StudentsScreen} />
      <Tabs.Screen name="profile" component={ProfileScreen} />
      <Tabs.Screen name="settings" component={SettingsScreen} />
    </Tabs.Navigator>
  );
}
