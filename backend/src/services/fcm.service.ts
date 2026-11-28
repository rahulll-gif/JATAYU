import { initializeApp, getApps, cert, AppOptions } from 'firebase-admin/app';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import { fcmTokenStore } from './fcm-store.js';
import { FcmDeviceToken } from './fcm-store.js';

let adminApp: ReturnType<typeof initializeApp> | null = null;
let adminMessaging: Messaging | null = null;

export const FCM_DEMO_TOPIC = 'jatayu_demo_alerts';

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
    (process.env.FIREBASE_ADMIN_PRIVATE_KEY || process.env.FIREBASE_ADMIN_PRIVATE_KEY_B64)
  );
}

export function initFirebaseAdmin(): { app: ReturnType<typeof initializeApp>; messaging: Messaging } | null {
  if (!isFirebaseAdminConfigured()) {
    console.warn('[JATAYU FCM Admin] Firebase Admin credentials not configured. Set FIREBASE_ADMIN_* env vars.');
    return null;
  }

  if (adminApp && adminMessaging) {
    return { app: adminApp, messaging: adminMessaging };
  }

  try {
    const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY_B64
      ? Buffer.from(process.env.FIREBASE_ADMIN_PRIVATE_KEY_B64, 'base64').toString('utf-8')
      : process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    const options: AppOptions = {
      credential: cert({
        projectId: process.env.FIREBASE_ADMIN_PROJECT_ID!,
        clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL!,
        privateKey: privateKey!.replace(/\\n/g, '\n'),
      }),
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    };

    adminApp = getApps().length > 0 ? (getApps()[0] as ReturnType<typeof initializeApp>) : initializeApp(options);
    adminMessaging = getMessaging(adminApp);

    return { app: adminApp, messaging: adminMessaging };
  } catch (err: any) {
    console.error('[JATAYU FCM Admin] Firebase Admin initialization failed:', err.message);
    return null;
  }
}

export function getFirebaseAdminMessaging(): Messaging | null {
  return adminMessaging;
}

export interface RegisterTokenParams {
  token: string;
  username: string | null;
  userAgent: string | null;
}

export interface SubscribeTopicParams {
  token: string;
  topic: string;
}

export interface BroadcastParams {
  topic: string;
  message: string;
  title?: string;
}

export interface BroadcastResult {
  success: boolean;
  sent: number;
  failures: number;
  results: Array<{ token?: string; success: boolean; error?: string }>;
}

export class FcmService {
  public async registerDeviceToken(params: RegisterTokenParams): Promise<{ success: boolean; token: string; message: string }> {
    try {
      const device = fcmTokenStore.registerToken({
        token: params.token,
        username: params.username,
        userAgent: params.userAgent,
      });

      return {
        success: true,
        token: device.token,
        message: 'Device token registered successfully.',
      };
    } catch (err: any) {
      return {
        success: false,
        token: params.token,
        message: err.message || 'Failed to register device token.',
      };
    }
  }

  public async unregisterDeviceToken(token: string): Promise<{ success: boolean; message: string }> {
    try {
      const deleted = fcmTokenStore.deleteToken(token);
      return {
        success: deleted,
        message: deleted ? 'Device token unregistered.' : 'Device token not found.',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Failed to unregister device token.',
      };
    }
  }

  public async subscribeToTopic(params: SubscribeTopicParams): Promise<{ success: boolean; subscribed: boolean; message: string }> {
    const admin = initFirebaseAdmin();
    const device = fcmTokenStore.getTokenByToken(params.token);

    if (!device) {
      return { success: false, subscribed: false, message: 'Device token not registered.' };
    }

    if (fcmTokenStore.isSubscribedToTopic(device.id, params.topic)) {
      return { success: true, subscribed: true, message: 'Already subscribed to topic.' };
    }

    try {
      if (admin && admin.messaging) {
        await admin.messaging.subscribeToTopic([params.token], params.topic);
      }

      fcmTokenStore.subscribeToTopic(device.id, params.topic);

      return { success: true, subscribed: true, message: 'Subscribed to topic successfully.' };
    } catch (err: any) {
      return { success: false, subscribed: false, message: err.message || 'Failed to subscribe to topic.' };
    }
  }

  public async unsubscribeFromTopic(params: SubscribeTopicParams): Promise<{ success: boolean; subscribed: boolean; message: string }> {
    const device = fcmTokenStore.getTokenByToken(params.token);

    if (!device) {
      return { success: false, subscribed: false, message: 'Device token not registered.' };
    }

    try {
      const admin = initFirebaseAdmin();
      if (admin && admin.messaging) {
        await admin.messaging.unsubscribeFromTopic([params.token], params.topic);
      }

      fcmTokenStore.unsubscribeFromTopic(device.id, params.topic);

      return { success: true, subscribed: false, message: 'Unsubscribed from topic successfully.' };
    } catch (err: any) {
      return { success: false, subscribed: true, message: err.message || 'Failed to unsubscribe from topic.' };
    }
  }

  public async sendToTopic(params: BroadcastParams): Promise<BroadcastResult> {
    const admin = initFirebaseAdmin();
    if (!admin || !admin.messaging) {
      return {
        success: false,
        sent: 0,
        failures: 0,
        results: [],
      };
    }

    const tokens = fcmTokenStore.getTokensForTopic(params.topic);

    if (tokens.length === 0) {
      return {
        success: true,
        sent: 0,
        failures: 0,
        results: [],
      };
    }

    const message = {
      notification: {
        title: params.title || 'JATAYU Alert',
        body: params.message,
      },
      data: {
        topic: params.topic,
        click_action: '/',
        timestamp: new Date().toISOString(),
      },
      topic: params.topic,
    };

    try {
      await admin.messaging.send(message);

      return {
        success: true,
        sent: 1,
        failures: 0,
        results: [{ success: true }],
      };
    } catch (err: any) {
      return {
        success: false,
        sent: 0,
        failures: tokens.length,
        results: tokens.map((t) => ({ token: t, success: false, error: err.message || 'Send failed' })),
      };
    }
  }

  public async sendToTokens(tokens: string[], message: string, title?: string): Promise<BroadcastResult> {
    const admin = initFirebaseAdmin();
    if (!admin || !admin.messaging) {
      return { success: false, sent: 0, failures: tokens.length, results: tokens.map((t) => ({ token: t, success: false, error: 'Admin not configured' })) };
    }

    const payload = {
      notification: {
        title: title || 'JATAYU Alert',
        body: message,
      },
      data: {
        click_action: '/',
        timestamp: new Date().toISOString(),
      },
      tokens,
    };

    try {
      const response = await admin.messaging.sendEachForMulticast(payload);

      const results = response.responses.map((r, i) => ({
        token: tokens[i],
        success: r.success,
        error: r.success ? undefined : r.error?.message,
      }));

      return {
        success: response.failureCount === 0,
        sent: response.successCount,
        failures: response.failureCount,
        results,
      };
    } catch (err: any) {
      return {
        success: false,
        sent: 0,
        failures: tokens.length,
        results: tokens.map((t) => ({ token: t, success: false, error: err.message || 'Send failed' })),
      };
    }
  }

  public getTokenStats(): { totalTokens: number; activeTokens: number; demoTopicDeviceCount: number } {
    return fcmTokenStore.getStats();
  }

  public getActiveTokens(): FcmDeviceToken[] {
    return fcmTokenStore.getActiveTokens();
  }
}

export const fcmService = new FcmService();
