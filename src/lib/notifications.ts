// ============================================
// lib/notifications.ts - COMPLETE NOTIFICATION SYSTEM WITH IP TRACKING
//
// Ported from expo-notifications to bare RN. Expo's push token + exp.host
// relay only exist inside Expo's own cloud (tied to an EAS project id) — a
// bare build has no equivalent, so this now gets an FCM token from Firebase
// and posts through FCM's send API instead. Foreground notification display
// (which expo-notifications handled internally) now goes through Notifee.
// Every exported function keeps its original name/shape so nothing outside
// this file — RootNavigator's deep-link handling in particular — had to change.
// ============================================

import messaging from '@react-native-firebase/messaging';
import { getApps } from '@react-native-firebase/app';
import notifee, { EventType } from '@notifee/react-native';
import { supabase } from './supabase';
import { Platform } from 'react-native';

// False until the platform's Firebase config file is bundled
// (android/app/google-services.json / ios/GoogleService-Info.plist). Without
// it there is no [DEFAULT] app and every messaging() call throws, so FCM is
// skipped entirely rather than crashing the app on launch.
export const isFirebaseReady = (): boolean => getApps().length > 0;

export const pendingNavigation = {
    diaryAssignmentId: null as string | null,
    lectureId: null as string | null,
    timetableEntry: null as boolean | null,
    quizId: null as string | null,
    quizMarkedResultId: null as string | null,
};

// ============================================
// HELPER: GET DEVICE IP ADDRESS
// ============================================
async function getDeviceIP(): Promise<string | null> {
    try {
        console.log('🌐 [IP] Fetching device IP address...');
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        console.log('✅ [IP] IP address fetched:', data.ip);
        return data.ip;
    } catch (error) {
        console.log('❌ [IP] Error fetching IP:', error);
        try {
            console.log('🔄 [IP] Trying fallback IP service...');
            const response = await fetch('https://api.ipify.org');
            const ip = await response.text();
            console.log('✅ [IP] IP address fetched (fallback):', ip);
            return ip;
        } catch (fallbackError) {
            console.log('❌ [IP] Fallback also failed:', fallbackError);
            return null;
        }
    }
}

// ============================================
// 1. SETUP NOTIFICATION HANDLERS (Foreground + Background)
// ============================================
export function setupNotificationHandlers() {
    console.log('📱 [SETUP] Starting notification handler setup...');

    if (!isFirebaseReady()) {
        console.warn('⚠️ [SETUP] Firebase not configured — push notifications disabled');
        return () => {};
    }

    // Show a system banner for messages that arrive while the app is
    // foregrounded — Firebase alone stays silent in foreground, this is
    // what expo-notifications' setNotificationHandler used to do for us.
    const unsubscribeForeground = messaging().onMessage(async (remoteMessage) => {
        console.log('📨 [FOREGROUND] Notification received:', {
            title: remoteMessage.notification?.title,
            body: remoteMessage.notification?.body,
            data: remoteMessage.data,
        });

        await notifee.displayNotification({
            title: remoteMessage.notification?.title,
            body: remoteMessage.notification?.body,
            data: remoteMessage.data,
            android: { channelId: await ensureDefaultChannel(), pressAction: { id: 'default' } },
        });
    });

    console.log('✅ [SETUP] Notification handlers registered');

    return () => {
        unsubscribeForeground();
    };
}

let defaultChannelId: string | null = null;
export async function ensureDefaultChannel(): Promise<string> {
    if (defaultChannelId) return defaultChannelId;
    defaultChannelId = await notifee.createChannel({
        id: 'default',
        name: 'Default',
        vibration: true,
        vibrationPattern: [0, 250, 250, 250],
        lights: true,
        lightColor: '#b6d509',
    });
    return defaultChannelId;
}

// Used by AuthContext.deleteDeviceToken on sign-out, so it deletes the exact
// same token registerDeviceForNotifications() saved at sign-in.
export async function getCurrentPushToken(): Promise<string | null> {
    if (!isFirebaseReady()) return null;
    try {
        return await messaging().getToken();
    } catch {
        return null;
    }
}

// Used by NotificationContext to refetch the in-app notification list when a
// push arrives while the app is open — the bare-RN analog of
// expo-notifications' addNotificationReceivedListener.
export function subscribeToForegroundMessages(onReceived: () => void) {
    if (!isFirebaseReady()) return () => {};
    return messaging().onMessage(() => onReceived());
}

// ============================================
// 2. REGISTER DEVICE FOR NOTIFICATIONS (WITH IP)
// ============================================
export async function registerDeviceForNotifications(userId: string) {
    try {
        console.log('🚀 [REGISTER] Starting device registration for user:', userId);

        if (!isFirebaseReady()) {
            console.warn('⚠️ [REGISTER] Firebase not configured — skipping push registration');
            return;
        }

        console.log('🔔 [PERMISSION] Requesting notification permissions...');
        const authStatus = await messaging().requestPermission();
        const granted =
            authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
            authStatus === messaging.AuthorizationStatus.PROVISIONAL;
        console.log('📌 [PERMISSION] Permission status:', authStatus);

        if (!granted) {
            console.log('❌ [PERMISSION] Push notification permission denied');
            return;
        }

        console.log('🎫 [TOKEN] Getting FCM push token...');
        const token = await messaging().getToken();

        console.log('✨ [TOKEN] FCM Push Token received:', token);
        console.log('📱 [TOKEN] Token length:', token?.length);

        if (!token) {
            console.log('❌ [TOKEN] No token received from Firebase');
            return;
        }

        const deviceIP = await getDeviceIP();
        console.log('🌐 [REGISTER] Device IP:', deviceIP || 'Not available');

        console.log('💾 [SUPABASE] Saving to devices table...');
        const { data: upsertData, error } = await supabase
            .from('devices')
            .upsert({
                user_id: userId,
                token: token,
                platform: Platform.OS,
                ip_address: deviceIP,
                updated_at: new Date().toISOString(),
            });

        console.log('📊 [SUPABASE] Upsert response:', { data: upsertData, error });

        if (error) {
            console.log('❌ [SUPABASE] Error storing token:', error.message);
            return;
        }

        console.log('✅ [REGISTER] Device registered successfully');
    } catch (error) {
        console.log('❌ [REGISTER] CATCH Error:', error);
        console.log('❌ [REGISTER] Error details:', JSON.stringify(error));
    }
}

// ============================================
// 3. SEND PUSH NOTIFICATION TO USER (SINGLE OR MULTIPLE DEVICES)
//
// NOTE: FCM's send API requires a service-account credential and must be
// called from a trusted server, not the client app (unlike Expo's exp.host
// relay, which accepted plain push tokens from anywhere). This keeps the
// same fetch-devices → build messages → send shape, but the endpoint below
// is your own backend/edge-function that forwards to FCM — wire that up
// server-side; nothing else in the app needs to change.
// ============================================
export async function sendPushNotification({
    userId,
    title,
    body,
    data = {},
}: {
    userId: string;
    title: string;
    body: string;
    data?: Record<string, any>;
}) {
    try {
        console.log('📤 [SEND] Starting notification send...');
        console.log('📤 [SEND] Details:', { userId, title, body, data });

        const { data: devices, error: fetchError } = await supabase
            .from('devices')
            .select('token, platform, ip_address')
            .eq('user_id', userId);

        console.log('🔍 [SEND] Fetch response:', { deviceCount: devices?.length, error: fetchError });

        if (fetchError) {
            console.log('❌ [SEND] Error fetching devices:', fetchError.message);
            return;
        }

        if (!devices || devices.length === 0) {
            console.log('❌ [SEND] No devices found for user:', userId);
            return;
        }

        console.log(`✨ [SEND] Found ${devices.length} device(s) for user ${userId}`);

        let sentCount = 0;
        let failedCount = 0;

        const messages = devices.map(device => ({
            to: device.token,
            title,
            body,
            data: data || {},
            sound: 'default',
            badge: 1,
            channelId: 'default',
        }));

        try {
            const response = await fetch('https://YOUR_BACKEND/api/push/send', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(messages),
            });

            const result = await response.json();
            console.log(`✅ [SEND] Push relay response:`, JSON.stringify(result));

            const statuses = Array.isArray(result?.data) ? result.data : [result?.data];
            statuses.forEach((s: any, i: number) => {
                if (s?.status === 'error') {
                    console.log(`⚠️ [SEND] Token ${i + 1} error:`, s.message, s.details);
                    failedCount++;
                } else {
                    sentCount++;
                }
            });
        } catch (fetchError) {
            console.log('❌ [SEND] Fetch error:', fetchError);
            failedCount = devices.length;
        }

        console.log(`📊 [SEND] Notification summary: ${sentCount} sent, ${failedCount} failed out of ${devices.length} devices`);

        if (sentCount === 0) {
            console.log('❌ [SEND] Failed to send notification to all devices');
            return;
        }

        console.log('✅ [SEND] Notifications sent successfully');
    } catch (error) {
        console.log('❌ [SEND] CATCH Error:', error);
        console.log('❌ [SEND] Error details:', JSON.stringify(error));
    }
}

// ============================================
// 4. SCHEDULE LOCAL NOTIFICATION (For Testing)
// ============================================
export async function scheduleTestNotification(
    delaySeconds: number = 5
) {
    try {
        console.log('⏰ [TEST] Scheduling test notification in', delaySeconds, 'seconds...');

        await notifee.createTriggerNotification(
            {
                title: '🧪 Test Notification',
                body: 'This is a test notification to verify setup',
                data: { type: 'test', timestamp: new Date().toISOString() },
                android: { channelId: await ensureDefaultChannel() },
            },
            { type: 1 /* TriggerType.TIMESTAMP */, timestamp: Date.now() + delaySeconds * 1000 } as any,
        );

        console.log('✅ [TEST] Test notification scheduled');
    } catch (error) {
        console.log('❌ [TEST] Error scheduling test notification:', error);
    }
}

// ============================================
// 5. GET DEVICE INFO (For Debugging)
// ============================================
export async function getDeviceInfo(userId: string) {
    try {
        console.log('🔎 [DEBUG] Fetching device info for user:', userId);
        const { data, error } = await supabase
            .from('devices')
            .select('*')
            .eq('user_id', userId);
        console.log('🔎 [DEBUG] Device info:', { data, error });
        return data;
    } catch (error) {
        console.log('❌ [DEBUG] Error fetching device info:', error);
        return null;
    }
}

// ============================================
// 6. UPDATE DEVICE IP (Manually refresh IP)
// ============================================
export async function updateDeviceIP(userId: string) {
    try {
        console.log('🔄 [UPDATE IP] Updating device IP for user:', userId);
        const deviceIP = await getDeviceIP();

        if (!deviceIP) {
            console.log('❌ [UPDATE IP] Could not fetch IP address');
            return;
        }

        const { error } = await supabase
            .from('devices')
            .update({
                ip_address: deviceIP,
                updated_at: new Date().toISOString()
            })
            .eq('user_id', userId);

        if (error) {
            console.log('❌ [UPDATE IP] Error updating IP:', error.message);
            return;
        }

        console.log('✅ [UPDATE IP] IP address updated successfully:', deviceIP);
    } catch (error) {
        console.log('❌ [UPDATE IP] Error:', error);
    }
}

// ============================================
// 7. NOTIFICATION-TAP SOURCE — replaces expo-notifications' useLastNotificationResponse
// ============================================
export type TappedNotification = { id: string; data: Record<string, any> };

// RootNavigator calls this once; it covers all three ways a tap can reach the
// app (foreground via Notifee, background→foreground via Notifee, and
// cold-start via both Notifee's and Firebase's "initial notification" APIs)
// and reports each through the same onTap(id, data) shape the old
// useLastNotificationResponse hook produced.
export function subscribeToNotificationTaps(onTap: (n: TappedNotification) => void) {
    const unsubscribeForegroundEvent = notifee.onForegroundEvent(({ type, detail }) => {
        if (type === EventType.PRESS && detail.notification) {
            onTap({
                id: detail.notification.id ?? String(Date.now()),
                data: (detail.notification.data as Record<string, any>) ?? {},
            });
        }
    });

    notifee.onBackgroundEvent(async ({ type, detail }) => {
        if (type === EventType.PRESS && detail.notification) {
            onTap({
                id: detail.notification.id ?? String(Date.now()),
                data: (detail.notification.data as Record<string, any>) ?? {},
            });
        }
    });

    notifee.getInitialNotification().then((initial) => {
        if (initial?.notification) {
            onTap({
                id: initial.notification.id ?? String(Date.now()),
                data: (initial.notification.data as Record<string, any>) ?? {},
            });
        }
    });

    if (!isFirebaseReady()) {
        return () => {
            unsubscribeForegroundEvent();
        };
    }

    const unsubscribeOpenedApp = messaging().onNotificationOpenedApp((remoteMessage) => {
        if (remoteMessage) {
            onTap({
                id: remoteMessage.messageId ?? String(Date.now()),
                data: (remoteMessage.data as Record<string, any>) ?? {},
            });
        }
    });

    messaging().getInitialNotification().then((remoteMessage) => {
        if (remoteMessage) {
            onTap({
                id: remoteMessage.messageId ?? String(Date.now()),
                data: (remoteMessage.data as Record<string, any>) ?? {},
            });
        }
    });

    return () => {
        unsubscribeForegroundEvent();
        unsubscribeOpenedApp();
    };
}
