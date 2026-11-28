import { Router, Request, Response } from 'express';
import { SmsService } from '../services/sms.service.js';
import { EarlyWarningStage } from '../types/sms.types.js';
import { getSharedUserStore } from '../auth/defaultStore.js';
import { createTokenService } from '../auth/tokens.js';
import { createAuthMiddleware } from '../auth/middleware.js';
import { config } from '../config.js';
import { JATAYU_PERMISSIONS } from '../auth/roles.js';

export function createSmsRouter(): Router {
  const router = Router();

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

  const smsService = new SmsService();

  // Enforce authentication on all /api/sms routes
  router.use(middleware.authenticate);

  // Start background watcher on boot
  smsService.startAutomatedWatcher(60000);

  // 1. Get statistics — public read
  router.get('/stats', (_req: Request, res: Response) => {
    res.status(200).json(smsService.getStats());
  });

  // 2. Get registered citizens / subscribers — public read
  router.get('/subscribers', (_req: Request, res: Response) => {
    const subscribers = smsService.getStore().getSubscribers(false);
    res.status(200).json({ subscribers, count: subscribers.length });
  });

  // 3. Register a citizen for alerts — public write
  router.post('/subscribers', (req: Request, res: Response) => {
    const { name, phone, district, state, language } = req.body;
    if (!name || !phone || !district) {
      res.status(400).json({ error: 'Name, phone number, and district are required.' });
      return;
    }

    try {
      const subscriber = smsService.getStore().addSubscriber({
        name,
        phone,
        district,
        state: state || 'India',
        language: language || 'en',
      });
      res.status(201).json({ message: 'Citizen subscriber registered successfully.', subscriber });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to register subscriber.' });
    }
  });

  // 4. Delete a subscriber — requires contact management permission
  router.delete('/subscribers/:id', middleware.requirePermission(JATAYU_PERMISSIONS.MANAGE_CONTACTS), (req: Request, res: Response) => {
    const { id } = req.params;
    const deleted = smsService.getStore().deleteSubscriber(id);
    if (deleted) {
      res.status(200).json({ message: 'Subscriber removed.' });
    } else {
      res.status(404).json({ error: 'Subscriber not found.' });
    }
  });

  // 5. Get broadcast history — requires SMS view permission
  router.get('/broadcasts', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_VIEW_ALL), (req: Request, res: Response) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
    const broadcasts = smsService.getStore().getBroadcasts(limit);
    res.status(200).json({ broadcasts });
  });

  // 6. Get recent live SMS deliveries — requires SMS view permission
  router.get('/recent-deliveries', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_VIEW_ALL), (req: Request, res: Response) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
    const deliveries = smsService.getStore().getRecentDeliveries(limit);
    res.status(200).json({ deliveries });
  });

  // 7. Trigger a Cyclone Early Warning Stage — requires SMS broadcast permission
  router.post('/trigger-cyclone-stage', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_SEND_BROADCAST), async (req: Request, res: Response) => {
    const { stage, cycloneName, affectedDistricts, customMessage } = req.body;

    const validStages: EarlyWarningStage[] = [
      'PRE_WATCH_72H',
      'ALERT_48H',
      'WARNING_24H',
      'LANDFALL_12H',
      'IMD_REALTIME',
    ];

    if (!stage || !validStages.includes(stage)) {
      res.status(400).json({
        error: `Invalid stage. Must be one of: ${validStages.join(', ')}`,
      });
      return;
    }

    try {
      const broadcast = await smsService.dispatchEarlyWarningStage({
        stage,
        cycloneName,
        affectedDistricts,
        customMessage,
        triggerSource: 'OPERATOR_EARLY_WARNING_DRILL',
      });

      res.status(200).json({
        success: true,
        message: `Emergency SMS Broadcast dispatched successfully (${broadcast.stage})`,
        broadcast,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to dispatch broadcast.' });
    }
  });

  // 8. Control background watcher — requires SMS broadcast permission
  router.post('/watcher/toggle', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_SEND_BROADCAST), (req: Request, res: Response) => {
    const { active } = req.body;
    if (active) {
      smsService.startAutomatedWatcher();
    } else {
      smsService.stopAutomatedWatcher();
    }
    res.status(200).json({ watcherActive: smsService.isWatcherActive() });
  });

  // 9. Force instant scan of IMD feed now — requires SMS broadcast permission
  router.post('/watcher/scan-now', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_SEND_BROADCAST), async (_req: Request, res: Response) => {
    try {
      const result = await smsService.scanAndDispatchCycloneAlerts();
      res.status(200).json({ success: true, result });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 10. Send Direct SMS to a real phone number — requires SMS direct send permission
  router.post('/send-direct', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_SEND_DIRECT), async (req: Request, res: Response) => {
    const { phone, message, recipientName, district, language } = req.body;

    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      res.status(400).json({ error: 'Valid recipient phone number is required.' });
      return;
    }

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Emergency message content cannot be empty.' });
      return;
    }

    try {
      const result = await smsService.sendDirectSms({
        phone: phone.trim(),
        message: message.trim(),
        recipientName: recipientName?.trim(),
        district: district?.trim(),
        language,
      });

      res.status(200).json({
        success: true,
        message: `Emergency SMS dispatched to ${result.delivery.phone}`,
        provider: result.provider,
        delivery: result.delivery,
        note: result.note,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to dispatch direct SMS.' });
    }
  });

  // 11. Get carrier gateway connection status — public read
  router.get('/gateway-status', (_req: Request, res: Response) => {
    res.status(200).json(smsService.getGatewayStatus());
  });

  // 12. Configure dynamic TextBee gateway credentials — requires gateway config permission
  router.post('/gateway-config', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_CONFIGURE_GATEWAY), (req: Request, res: Response) => {
    const { textbeeApiKey, textbeeDeviceId } = req.body;
    smsService.setGatewayConfig({
      textbeeApiKey,
      textbeeDeviceId,
    });
    res.status(200).json({
      success: true,
      message: 'TextBee SMS gateway configuration updated successfully.',
      status: smsService.getGatewayStatus(),
    });
  });

  // 13. Check TextBee device status — requires balance view permission
  router.get('/textbee-device', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_VIEW_BALANCE), async (_req: Request, res: Response) => {
    try {
      const result = await smsService.checkTextBeeDevice();
      res.status(result.success ? 200 : 502).json(result);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || 'TextBee device check failed.' });
    }
  });

  // 13b. Check TextBee message delivery status — requires balance view permission
  router.get('/message-status', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_VIEW_BALANCE), async (_req: Request, res: Response) => {
    const batchId = _req.query.batchId as string | undefined;
    try {
      const result = await smsService.checkMessageStatus(batchId);
      res.status(result.success ? 200 : 502).json(result);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || 'Message status check failed.' });
    }
  });

  // 14. Send SMS to all configured demo recipients via Fast2SMS — requires demo send permission
  router.post('/send-demo', middleware.requirePermission(JATAYU_PERMISSIONS.SMS_SEND_DEMO), async (req: Request, res: Response) => {
    const { message } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    try {
      const result = await smsService.sendSmsToDemoNumbers(message.trim());
      res.status(result.success ? 200 : 502).json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to send demo SMS.' });
    }
  });

  return router;
}
