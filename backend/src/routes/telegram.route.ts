import { Router, Request, Response } from 'express';
import { TelegramChannelAdapter } from '../services/telegram.service.js';

export const telegramRouter = Router();
const telegramAdapter = new TelegramChannelAdapter();

telegramRouter.get('/status', async (_req: Request, res: Response) => {
  const readiness = await telegramAdapter.checkReadiness();
  const configuredChatId = process.env.TELEGRAM_BROADCAST_CHAT_ID || '@JatayuDisasterAlerts';
  res.status(200).json({
    channel: 'TELEGRAM',
    ready: readiness.ready,
    reason: readiness.reason || null,
    broadcastChatId: configuredChatId,
  });
});

telegramRouter.post('/send', async (req: Request, res: Response) => {
  try {
    const {
      message,
      recipientIdentifier = process.env.TELEGRAM_BROADCAST_CHAT_ID || '@JatayuDisasterAlerts',
      headline,
      severity = 'WARNING',
      recommendedActions,
    } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({
        error: 'Message text is required.',
        code: 'MISSING_MESSAGE',
      });
      return;
    }

    const result = await telegramAdapter.send({
      recipientIdentifier,
      renderedMessage: message.trim(),
      metadata: {
        headline: headline || 'JATAYU Disaster Early Warning',
        severity,
        source: 'JATAYU_PLATFORM',
        recommendedActions: Array.isArray(recommendedActions) ? recommendedActions : undefined,
      },
    });

    const statusCode = result.outcome === 'ACCEPTED' ? 200 : 502;
    res.status(statusCode).json(result);
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Telegram delivery failed',
      code: 'TELEGRAM_ERROR',
    });
  }
});
