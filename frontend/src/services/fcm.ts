import { onMessage, getToken } from 'firebase/messaging';
import { fetchJson } from './api';
import { initFirebase, getFirebaseMessaging, FCM_DEMO_TOPIC } from '../config/firebase';

export interface FcmRegistrationResult {
  success: boolean;
  token?: string;
  error?: string;
}

export interface FcmSubscriptionResult {
  success: boolean;
  subscribed?: boolean;
  deviceCount?: number;
  error?: string;
}

export interface FcmBroadcastResult {
  success: boolean;
  sent?: number;
  failures?: number;
  results?: any[];
  error?: string;
}

let fcmInit: ReturnType<typeof initFirebase> | null = null;

function ensureFcmInit(): boolean {
  if (fcmInit) return true;
  fcmInit = initFirebase();
  return Boolean(fcmInit);
}

export function isFcmSupported(): boolean {
  return Boolean(ensureFcmInit() && getFirebaseMessaging());
}

export async function requestNotificationPermission(): Promise<{ granted: boolean; error?: string }> {
  if (!isFcmSupported()) {
    return { granted: false, error: 'FCM not supported in this browser/environment.' };
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      return { granted: true };
    }
    return { granted: false, error: `Notification permission not granted (${permission}).` };
  } catch (err: any) {
    return { granted: false, error: err.message || 'Failed to request notification permission.' };
  }
}

export async function getFcmToken(): Promise<string | null> {
  if (!isFcmSupported()) return null;
  const messaging = getFirebaseMessaging()!;
  try {
    const env = (import.meta as any).env;
    const token = await getToken(messaging, {
      vapidKey: env.VITE_FCM_VAPID_PUBLIC_KEY || '',
    } as any);
    return token || null;
  } catch (err: any) {
    console.error('[JATAYU FCM] getToken failed:', err.message);
    return null;
  }
}

export async function registerDeviceToken(token: string): Promise<FcmRegistrationResult> {
  try {
    const res = await fetchJson<{ success: boolean; token?: string; message?: string }>('/fcm/register', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    return { success: Boolean(res.success), token: res.token, error: res.success ? undefined : res.message };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to register device token.' };
  }
}

export async function subscribeToDemoTopic(token: string): Promise<FcmSubscriptionResult> {
  try {
    const res = await fetchJson<{ success: boolean; subscribed?: boolean; deviceCount?: number; message?: string }>(
      '/fcm/subscribe',
      {
        method: 'POST',
        body: JSON.stringify({ token, topic: FCM_DEMO_TOPIC }),
      }
    );
    return {
      success: Boolean(res.success),
      subscribed: res.subscribed,
      deviceCount: res.deviceCount,
      error: res.success ? undefined : res.message,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to subscribe to demo topic.' };
  }
}

export async function unsubscribeFromDemoTopic(token: string): Promise<FcmSubscriptionResult> {
  try {
    const res = await fetchJson<{ success: boolean; subscribed?: boolean; deviceCount?: number; message?: string }>(
      '/fcm/unsubscribe',
      {
        method: 'POST',
        body: JSON.stringify({ token, topic: FCM_DEMO_TOPIC }),
      }
    );
    return {
      success: Boolean(res.success),
      subscribed: res.subscribed,
      deviceCount: res.deviceCount,
      error: res.success ? undefined : res.message,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to unsubscribe from demo topic.' };
  }
}

export async function getDemoDeviceCount(): Promise<{ count: number; error?: string }> {
  try {
    const res = await fetchJson<{ count: number }>('/fcm/demo-device-count');
    return { count: res.count };
  } catch (err: any) {
    return { count: 0, error: err.message || 'Failed to fetch demo device count.' };
  }
}

export async function sendPushBroadcast(message: string): Promise<FcmBroadcastResult> {
  try {
    const res = await fetchJson<{ success: boolean; sent?: number; failures?: number; results?: any[]; message?: string }>(
      '/fcm/broadcast',
      {
        method: 'POST',
        body: JSON.stringify({ topic: FCM_DEMO_TOPIC, message }),
      }
    );
    return {
      success: Boolean(res.success),
      sent: res.sent,
      failures: res.failures,
      results: res.results,
      error: res.success ? undefined : res.message,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to send push broadcast.' };
  }
}

export function onForegroundMessage(callback: (payload: any) => void): (() => void) | null {
  if (!isFcmSupported()) return null;
  const messaging = getFirebaseMessaging()!;
  return onMessage(messaging, (payload) => {
    callback(payload);
  });
}

export { FCM_DEMO_TOPIC };
