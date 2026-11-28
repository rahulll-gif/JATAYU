import dotenv from 'dotenv';
dotenv.config();

import { TelegramChannelAdapter } from '../src/services/telegram.service.js';
import { TelegramSendParams } from '../src/types/telegram.types.js';

const EXACT_TEST_MESSAGE = `🟢 JATAYU SYSTEM TEST\n\nThis is a scheduled system verification message confirming that JATAYU's Telegram disaster-alert publishing integration is operational.\n\nThis is NOT an actual disaster warning. No emergency action is required.\n\n— JATAYU Team`;

async function main() {
  const destination = process.env.TELEGRAM_BROADCAST_CHAT_ID || '@JatayuDisasterAlerts';

  const adapter = new TelegramChannelAdapter();
  const readiness = await adapter.checkReadiness();
  if (!readiness.ready) {
    throw new Error(`Telegram adapter is not ready: ${readiness.reason}`);
  }

  const timestamp = new Date().toISOString();
  console.log(`[JATAYU Telegram] Executing single controlled Telegram post to: ${destination}`);
  console.log(`[JATAYU Telegram] Timestamp: ${timestamp}`);
  console.log(`[JATAYU Telegram] Dispatching single message...`);

  const params: TelegramSendParams = {
    deliveryId: `live_test_${Date.now()}`,
    alertId: 'system_verification_test',
    alertVersion: 1,
    recipientIdentifier: destination,
    renderedMessage: EXACT_TEST_MESSAGE,
    metadata: {
      source: 'SYSTEM_TEST',
      severity: 'INFO',
      category: 'SYSTEM',
      headline: '',
      isRoutine: true,
    },
    idempotencyKey: `idemp_live_${Date.now()}`,
  };

  const result = await adapter.send(params);

  console.log(`[JATAYU Telegram] Outcome: ${result.outcome}`);
  if (result.providerMessageId) {
    console.log(`[JATAYU Telegram] Provider Message ID: ${result.providerMessageId}`);
  }
  if (result.errorCode) {
    console.log(`[JATAYU Telegram] Error Code: ${result.errorCode}`);
  }
  if (result.errorMessage) {
    console.log(`[JATAYU Telegram] Error Message: ${result.errorMessage}`);
  }
  console.log(`[JATAYU Telegram] Duration (ms): ${result.durationMs}`);

  const safeOutput = {
    sent: result.outcome === 'ACCEPTED',
    outcome: result.outcome,
    providerMessageId: result.providerMessageId || null,
    destination,
    timestamp,
    errorCode: result.errorCode || null,
    errorMessage: result.errorMessage || null,
  };
  console.log('---RESULT_JSON_START---');
  console.log(JSON.stringify(safeOutput, null, 2));
  console.log('---RESULT_JSON_END---');
}

main().catch((err) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  let msg = err.message || String(err);
  if (token) {
    msg = msg.split(token).join('[REDACTED_BOT_TOKEN]');
  }
  console.error('[JATAYU Telegram] Execution failed:', msg);
  process.exit(1);
});
