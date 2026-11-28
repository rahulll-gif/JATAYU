import { Router, Request, Response } from 'express';
import { fcmService, FCM_DEMO_TOPIC } from '../services/fcm.service.js';
import { createAuthMiddleware } from '../auth/middleware.js';
import { createTokenService } from '../auth/tokens.js';
import { getSharedUserStore } from '../auth/defaultStore.js';
import { config } from '../config.js';
import { JATAYU_ROLES } from '../auth/roles.js';

export const fcmRouter = Router();

const userStore = getSharedUserStore();
const tokenService = createTokenService({
  secret: config.auth.jwtSecret,
  defaultTtlSeconds: config.auth.jwtTtlSeconds,
  revocationChecker: (token) => userStore.isTokenRevoked(token),
});

const middleware = createAuthMiddleware({
  tokenService,
  userStore,
  trustProxy: config.auth.trustProxy,
});

// Require authentication for all FCM endpoints
fcmRouter.use(middleware.authenticate);

// Allow all authenticated roles to register/subscribe (demo topic is opt-in)
// Broadcast is restricted to ADMIN / GOVERNMENT / RESPONDER

// POST /api/fcm/register — Register an FCM device token
fcmRouter.post('/register', async (req: Request, res: Response) => {
  const { token, userAgent } = req.body || {};
  if (!token || typeof token !== 'string' || !token.trim()) {
    res.status(400).json({ error: 'FCM device token is required.', code: 'MISSING_TOKEN' });
    return;
  }

  const result = await fcmService.registerDeviceToken({
    token: token.trim(),
    username: req.user?.username || null,
    userAgent: userAgent || req.headers['user-agent'] || null,
  });

  res.status(result.success ? 200 : 500).json(result);
});

// POST /api/fcm/unregister — Unregister an FCM device token
fcmRouter.post('/unregister', async (req: Request, res: Response) => {
  const { token } = req.body || {};
  if (!token || typeof token !== 'string' || !token.trim()) {
    res.status(400).json({ error: 'FCM device token is required.', code: 'MISSING_TOKEN' });
    return;
  }

  const result = await fcmService.unregisterDeviceToken(token.trim());
  res.status(result.success ? 200 : 404).json(result);
});

// POST /api/fcm/subscribe — Subscribe a device to a topic (demo topic only unless admin)
fcmRouter.post('/subscribe', async (req: Request, res: Response) => {
  const { token, topic } = req.body || {};
  if (!token || typeof token !== 'string' || !token.trim()) {
    res.status(400).json({ error: 'FCM device token is required.', code: 'MISSING_TOKEN' });
    return;
  }
  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ error: 'Topic is required.', code: 'MISSING_TOPIC' });
    return;
  }

  // Security: Only ADMIN/GOVERNMENT can subscribe to arbitrary topics.
  // CITIZEN/RESPONDER/RESEARCHER can only subscribe to the demo topic.
  const isAdmin = req.user?.role === JATAYU_ROLES.ADMIN;
  const isGovernment = req.user?.role === JATAYU_ROLES.GOVERNMENT;
  const isDemoTopic = topic.trim() === FCM_DEMO_TOPIC;

  if (!isAdmin && !isGovernment && !isDemoTopic) {
    res.status(403).json({
      error: 'Only the demo topic jatayu_demo_alerts is available for self-subscription.',
      code: 'TOPIC_RESTRICTED',
    });
    return;
  }

  const result = await fcmService.subscribeToTopic({
    token: token.trim(),
    topic: topic.trim(),
  });

  res.status(result.success ? 200 : 400).json(result);
});

// POST /api/fcm/unsubscribe — Unsubscribe a device from a topic
fcmRouter.post('/unsubscribe', async (req: Request, res: Response) => {
  const { token, topic } = req.body || {};
  if (!token || typeof token !== 'string' || !token.trim()) {
    res.status(400).json({ error: 'FCM device token is required.', code: 'MISSING_TOKEN' });
    return;
  }
  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ error: 'Topic is required.', code: 'MISSING_TOPIC' });
    return;
  }

  const result = await fcmService.unsubscribeFromTopic({
    token: token.trim(),
    topic: topic.trim(),
  });

  res.status(result.success ? 200 : 400).json(result);
});

// GET /api/fcm/demo-device-count — Number of devices subscribed to demo topic
fcmRouter.get('/demo-device-count', (_req: Request, res: Response) => {
  const count = fcmService.getTokenStats().demoTopicDeviceCount;
  res.status(200).json({ count });
});

// GET /api/fcm/stats — FCM token statistics (admin only)
fcmRouter.get('/stats', middleware.requireRoles([JATAYU_ROLES.ADMIN]), (_req: Request, res: Response) => {
  res.status(200).json(fcmService.getTokenStats());
});

// POST /api/fcm/broadcast — Send a push notification to a topic (admin/government/responder only)
fcmRouter.post(
  '/broadcast',
  middleware.requireRoles([JATAYU_ROLES.ADMIN, JATAYU_ROLES.GOVERNMENT, JATAYU_ROLES.RESPONDER]),
  async (req: Request, res: Response) => {
    const { topic, message, title } = req.body || {};

    if (!topic || typeof topic !== 'string' || !topic.trim()) {
      res.status(400).json({ error: 'Topic is required.', code: 'MISSING_TOPIC' });
      return;
    }
    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message is required.', code: 'MISSING_MESSAGE' });
      return;
    }

    // Security: only allow broadcast to the demo topic unless the caller is ADMIN.
    const isAdmin = req.user?.role === JATAYU_ROLES.ADMIN;
    const isDemoTopic = topic.trim() === FCM_DEMO_TOPIC;
    if (!isAdmin && !isDemoTopic) {
      res.status(403).json({
        error: 'Broadcasts are restricted to the demo topic jatayu_demo_alerts.',
        code: 'TOPIC_RESTRICTED',
      });
      return;
    }

    const result = await fcmService.sendToTopic({
      topic: topic.trim(),
      message: message.trim(),
      title: title || 'JATAYU Alert',
    });

    res.status(result.success ? 200 : 500).json({
      success: result.success,
      sent: result.sent,
      failures: result.failures,
      message: result.success ? `Push notification sent to ${result.sent} device(s).` : 'Failed to send push notification.',
      results: result.results,
    });
  }
);
