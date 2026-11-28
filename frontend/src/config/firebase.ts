import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getMessaging, Messaging } from 'firebase/messaging';

export const FCM_DEMO_TOPIC = 'jatayu_demo_alerts';

let app: FirebaseApp | null = null;
let messaging: Messaging | null = null;

export function isFirebaseSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

export function getFirebaseConfig() {
  const env = (import.meta as any).env;
  return {
    apiKey: env.VITE_FIREBASE_API_KEY || '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: env.VITE_FIREBASE_PROJECT_ID || 'jatayu-c2c8f',
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: env.VITE_FIREBASE_APP_ID || '',
  };
}

export function initFirebase(): { app: FirebaseApp; messaging: Messaging } | null {
  if (!isFirebaseSupported()) {
    return null;
  }

  const config = getFirebaseConfig();

  if (!config.apiKey || !config.authDomain || !config.appId || !config.messagingSenderId) {
    console.warn('[JATAYU FCM] Firebase config incomplete. Set VITE_FIREBASE_* environment variables.');
    return null;
  }

  try {
    app = getApps().length > 0 ? (getApps()[0] as FirebaseApp) : initializeApp(config);
    messaging = getMessaging(app);
    return { app, messaging };
  } catch (err: any) {
    console.error('[JATAYU FCM] Firebase initialization failed:', err.message);
    return null;
  }
}

export function getFirebaseMessaging(): Messaging | null {
  return messaging;
}
