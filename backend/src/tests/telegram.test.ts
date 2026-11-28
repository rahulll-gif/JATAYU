import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { TelegramChannelAdapter } from '../services/telegram.service.js';

describe('JATAYU Telegram Integration Tests', () => {
  it('1. checks readiness correctly when token is absent vs present', async () => {
    const unconfigured = new TelegramChannelAdapter({ botToken: '' });
    const res1 = await unconfigured.checkReadiness();
    expect(res1.ready).toBe(false);
    expect(res1.reason).toBe('TELEGRAM_BOT_TOKEN_NOT_CONFIGURED');

    const configured = new TelegramChannelAdapter({ botToken: 'mock_test_token_12345' });
    const res2 = await configured.checkReadiness();
    expect(res2.ready).toBe(true);
  });

  it('2. formats disaster warnings with official badges and helplines', () => {
    const adapter = new TelegramChannelAdapter({ botToken: 'mock_token' });
    const formatted = adapter.formatMessage({
      recipientIdentifier: '@JatayuDisasterAlerts',
      renderedMessage: 'Severe cyclone warning for Bapatla coastal belt.',
      metadata: {
        source: 'OFFICIAL_IMD',
        severity: 'EMERGENCY',
        headline: 'Cyclone Landfall Imminent',
        recommendedActions: ['Evacuate low lying areas', 'Seek shelter in RCC buildings'],
      },
    });

    expect(formatted).toContain('🚨 [OFFICIAL IMD WARNING — EMERGENCY]');
    expect(formatted).toContain('Cyclone Landfall Imminent');
    expect(formatted).toContain('Severe cyclone warning for Bapatla coastal belt.');
    expect(formatted).toContain('Recommended Actions:');
    expect(formatted).toContain('• Evacuate low lying areas');
    expect(formatted).toContain('Emergency Helplines: National Emergency: 112');
  });

  it('3. sanitizes bot token in error messages to prevent credential leaks', () => {
    const secretToken = 'bot123456789:ABCdefGHIjklMNOpqrSTU';
    const adapter = new TelegramChannelAdapter({ botToken: secretToken });

    const err = new Error(`Failed to contact https://api.telegram.org/${secretToken}/sendMessage`);
    const sanitized = adapter.sanitizeError(err);

    expect(sanitized.message).not.toContain(secretToken);
    expect(sanitized.message).toContain('[REDACTED_BOT_TOKEN]');
  });

  it('4. rejects sending when destination or recipientIdentifier is empty', async () => {
    const adapter = new TelegramChannelAdapter({ botToken: 'valid_mock_token' });
    const res = await adapter.send({
      recipientIdentifier: '',
      renderedMessage: 'Test message',
    });

    expect(res.outcome).toBe('FAILED_PERMANENT');
    expect(res.errorCode).toBe('MISSING_DESTINATION');
  });

  it('5. successfully delivers via mock Telegram client returning ACCEPTED', async () => {
    const mockClient = {
      sendMessage: vi.fn().mockResolvedValue({
        ok: true,
        result: {
          message_id: 998822,
          chat: { id: '@JatayuDisasterAlerts' },
        },
      }),
    };

    const adapter = new TelegramChannelAdapter({
      client: mockClient,
      botToken: 'mock_token',
    });

    const res = await adapter.send({
      recipientIdentifier: '@JatayuDisasterAlerts',
      renderedMessage: 'Live storm update dispatched to broadcast channel.',
      metadata: {
        severity: 'WARNING',
        headline: 'Storm Advisory',
      },
    });

    expect(res.outcome).toBe('ACCEPTED');
    expect(res.providerMessageId).toBe('998822');
    expect(mockClient.sendMessage).toHaveBeenCalled();
  });

  it('6. GET /api/telegram/status returns channel readiness status', async () => {
    const res = await request(app).get('/api/telegram/status');
    expect(res.status).toBe(200);
    expect(res.body.channel).toBe('TELEGRAM');
    expect(typeof res.body.ready).toBe('boolean');
    expect(res.body.broadcastChatId).toBeDefined();
  });

  it('7. POST /api/telegram/send rejects missing message body with 400', async () => {
    const res = await request(app).post('/api/telegram/send').send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('MISSING_MESSAGE');
  });
});
