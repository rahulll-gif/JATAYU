import {
  TelegramAdapterOptions,
  TelegramClient,
  TelegramSendParams,
  TelegramSendResult,
} from '../types/telegram.types.js';

export const TELEGRAM_MAX_TEXT_LENGTH = 4096;

/**
 * Telegram Channel Adapter for JATAYU.
 * Delivers formatted disaster warnings and routine updates through Telegram Bot API.
 * Captures Telegram message IDs and normalizes error outcomes.
 */
export class TelegramChannelAdapter {
  public readonly channelType = 'TELEGRAM';
  private client: TelegramClient;
  private token: string;
  private hasCustomClient: boolean;
  private apiBase: string;

  constructor(options: TelegramAdapterOptions = {}) {
    this.token = (
      options.botToken !== undefined
        ? options.botToken
        : process.env.TELEGRAM_BOT_TOKEN || ''
    ).trim();
    this.hasCustomClient = Boolean(options.client);
    this.apiBase = (
      options.apiBase ||
      process.env.TELEGRAM_API ||
      'https://api.telegram.org'
    ).replace(/\/$/, '');

    if (options.client) {
      this.client = options.client;
    } else {
      const token = this.token;
      const base = this.apiBase;
      const fetcher = options.fetchFn || fetch;

      this.client = {
        async sendMessage(params: {
          chat_id: string;
          text: string;
          disable_web_page_preview?: boolean;
        }) {
          if (!token) {
            throw new Error('Telegram bot token not configured');
          }
          const res = await fetcher(`${base}/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
            signal: AbortSignal.timeout(30000),
          });
          const data = (await res.json().catch(() => ({}))) as any;
          if (!res.ok || !data.ok) {
            const err: any = new Error(data.description || `HTTP ${res.status}`);
            err.statusCode = res.status;
            err.errorCode = data.error_code;
            err.description = data.description;
            throw err;
          }
          return data;
        },
      };
    }
  }

  /**
   * Sanitizes error messages to ensure bot tokens never leak into logs or responses.
   */
  public sanitizeError(err: any): { message: string; description?: string } {
    let msg = err?.message || 'Unknown Telegram error';
    let desc = err?.description;
    if (this.token && this.token.length >= 5) {
      msg = msg.split(this.token).join('[REDACTED_BOT_TOKEN]');
      if (desc && typeof desc === 'string') {
        desc = desc.split(this.token).join('[REDACTED_BOT_TOKEN]');
      }
    }
    return { message: msg, description: desc };
  }

  /**
   * Formats message text with emergency contacts and bounds length to 4096 characters.
   */
  public formatMessage(params: TelegramSendParams): string {
    const metadata = params.metadata || {};
    if (metadata.source === 'SYSTEM_TEST') {
      return params.renderedMessage;
    }

    const lines: string[] = [];
    const severity = metadata.severity || 'WARNING';

    // Header badge
    if (metadata.source === 'OFFICIAL_IMD') {
      lines.push(`🚨 [OFFICIAL IMD WARNING — ${severity}]`);
    } else if (metadata.source === 'DEMO_DATA') {
      lines.push(`🧪 [SIMULATED DRILL — ${severity}]`);
    } else if (metadata.source === 'CONTROLLED_DEMO') {
      const isSim = Boolean(metadata.isSimulated);
      lines.push(
        `🧪 [JATAYU DEMONSTRATION — ${isSim ? 'SIMULATED SCENARIO' : 'LIVE TELEMETRY'} — ${severity}]`
      );
    } else if (metadata.isRoutine) {
      lines.push(`ℹ️ [ROUTINE ADVISORY]`);
    } else {
      lines.push(`⚠️ [JATAYU ADVISORY — ${severity}]`);
    }

    if (metadata.headline) {
      lines.push(metadata.headline);
    }
    lines.push('');
    lines.push(params.renderedMessage);

    if (metadata.source === 'CONTROLLED_DEMO') {
      const isSim = Boolean(metadata.isSimulated);
      lines.push('');
      if (isSim) {
        lines.push(
          '⚠️ NOTICE: This is a controlled JATAYU live distribution demonstration using SIMULATED/SYNTHETIC scenario conditions. This is NOT a real-time emergency warning and NOT an official government evacuation directive. Heuristic model output — refer strictly to official IMD/SDMA bulletins for actual disaster warnings.'
        );
      } else {
        const obsTime = metadata.dataTimestamp || '';
        const timeNote = obsTime ? ` (${obsTime})` : '';
        const attribution =
          metadata.sourceAttribution || 'Weather data source: Open-Meteo';
        lines.push(
          `ℹ️ NOTICE: This is a controlled JATAYU live distribution demonstration evaluated against current meteorological observations. ${attribution}${timeNote}. Heuristic numerical model output — refer to IMD for official directives.`
        );
      }
    }

    // Recommended Actions
    if (metadata.recommendedActions && metadata.recommendedActions.length > 0) {
      lines.push('');
      lines.push('Recommended Actions:');
      for (const act of metadata.recommendedActions) {
        lines.push(`• ${act}`);
      }
    }

    // Emergency helplines (verified nationwide & disaster contacts)
    lines.push('');
    lines.push(
      'Emergency Helplines: National Emergency: 112 | Disaster Management (NDMA/SDMA): 1070 / 1077 | Ambulance: 108'
    );

    const combined = lines.join('\n');
    if (combined.length <= TELEGRAM_MAX_TEXT_LENGTH) {
      return combined;
    }

    // Truncate cleanly if exceeding 4096 characters
    const truncationNotice = '\n... [Message truncated to fit Telegram limit]';
    return (
      combined.slice(0, TELEGRAM_MAX_TEXT_LENGTH - truncationNotice.length) +
      truncationNotice
    );
  }

  public async send(params: TelegramSendParams): Promise<TelegramSendResult> {
    const startTime = Date.now();

    // 1. Strict Fail-Closed Validation for Simulation Metadata Conflicts
    if (params.isSimulation === true && params.metadata?.isSimulated === false) {
      return {
        outcome: 'FAILED_PERMANENT',
        errorCode: 'SIMULATION_METADATA_CONFLICT',
        errorMessage: 'Fail-closed guard: Conflicting simulation metadata (isSimulation=true with metadata.isSimulated=false).',
        durationMs: Date.now() - startTime,
      };
    }
    if (params.isSimulation === false && params.metadata?.isSimulated === true) {
      return {
        outcome: 'FAILED_PERMANENT',
        errorCode: 'SIMULATION_METADATA_CONFLICT',
        errorMessage: 'Fail-closed guard: Conflicting simulation metadata (isSimulation=false with metadata.isSimulated=true).',
        durationMs: Date.now() - startTime,
      };
    }

    // 2. Adapter-Layer Strict Simulation Isolation Guard
    // Under no circumstances can simulated drill events contact live external Telegram Bot APIs.
    const isSimulated = Boolean(
      params.isSimulation ||
      params.metadata?.isSimulated ||
      params.metadata?.source === 'DEMO_DATA' ||
      (params.metadata?.source === 'CONTROLLED_DEMO' && params.metadata?.isSimulated)
    );

    if (isSimulated) {
      const text = this.formatMessage(params);
      return {
        outcome: 'SIMULATED',
        providerMessageId: `sim_tg_${Date.now()}`,
        durationMs: Date.now() - startTime,
        rawResponse: {
          ok: true,
          simulated: true,
          channel: 'TELEGRAM',
          recipient: params.recipientIdentifier,
          preview: text.slice(0, 120),
        },
      };
    }

    // 3. Destination validation
    if (!params.recipientIdentifier || params.recipientIdentifier.trim().length === 0) {
      return {
        outcome: 'FAILED_PERMANENT',
        errorCode: 'MISSING_DESTINATION',
        errorMessage: 'Telegram recipient identifier is missing or empty',
        durationMs: Date.now() - startTime,
      };
    }

    // 4. Token configuration validation (when not using custom mock client)
    if (!this.hasCustomClient && (!this.token || this.token.length === 0)) {
      return {
        outcome: 'FAILED_PERMANENT',
        errorCode: 'MISSING_TELEGRAM_TOKEN',
        errorMessage: 'Telegram bot token is not configured',
        durationMs: Date.now() - startTime,
      };
    }

    try {
      const text = this.formatMessage(params);
      const res = await this.client.sendMessage({
        chat_id: params.recipientIdentifier,
        text,
        disable_web_page_preview: true,
      });

      const providerMessageId = res.result?.message_id
        ? String(res.result.message_id)
        : null;
      const durationMs = Date.now() - startTime;

      return {
        outcome: 'ACCEPTED',
        providerMessageId,
        durationMs,
        rawResponse: res,
      };
    } catch (err: any) {
      const durationMs = Date.now() - startTime;
      const { message: sanitizedMsg, description: sanitizedDesc } =
        this.sanitizeError(err);
      const desc = (sanitizedDesc || sanitizedMsg || '').toLowerCase();
      const status = err.statusCode || err.errorCode;

      // Missing token check
      if (
        desc.includes('bot token not configured') ||
        desc.includes('token is not configured')
      ) {
        return {
          outcome: 'FAILED_PERMANENT',
          errorCode: 'MISSING_TELEGRAM_TOKEN',
          errorMessage: 'Telegram bot token is not configured',
          durationMs,
        };
      }

      // Permanent client errors (invalid chat, bot blocked, user deactivated, unauthorized admin permissions)
      if (
        status === 400 ||
        status === 403 ||
        desc.includes('chat not found') ||
        desc.includes('bot was blocked') ||
        desc.includes('user is deactivated') ||
        desc.includes('invalid chat') ||
        desc.includes('not enough rights') ||
        desc.includes('have no rights to send a message') ||
        desc.includes('not an administrator')
      ) {
        let errorCode = 'TELEGRAM_CHAT_NOT_FOUND';
        if (desc.includes('blocked')) {
          errorCode = 'BOT_BLOCKED';
        } else if (
          status === 403 ||
          desc.includes('rights') ||
          desc.includes('admin')
        ) {
          errorCode = 'BOT_NOT_ADMIN';
        }
        return {
          outcome: 'FAILED_PERMANENT',
          errorCode,
          errorMessage:
            sanitizedMsg ||
            'Recipient chat unreachable or bot lacks administrator permissions',
          durationMs,
        };
      }

      // Retryable errors (rate limit 429, upstream 5xx, network timeout, fetch failed)
      if (
        status === 429 ||
        (status && status >= 500) ||
        desc.includes('too many requests') ||
        desc.includes('timeout') ||
        desc.includes('network') ||
        desc.includes('fetch failed')
      ) {
        return {
          outcome: 'FAILED_RETRYABLE',
          errorCode: status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_TEMPORARY_ERROR',
          errorMessage: sanitizedMsg || 'Temporary Telegram API failure, retryable',
          durationMs,
        };
      }

      // Fallback
      return {
        outcome: 'FAILED_PERMANENT',
        errorCode: 'TELEGRAM_ERROR',
        errorMessage: sanitizedMsg || 'Unknown Telegram error',
        durationMs,
      };
    }
  }

  public async checkReadiness(): Promise<{ ready: boolean; reason?: string }> {
    if (this.hasCustomClient) {
      return { ready: true };
    }
    if (!this.token || this.token.length === 0) {
      return { ready: false, reason: 'TELEGRAM_BOT_TOKEN_NOT_CONFIGURED' };
    }
    return { ready: true };
  }

  /**
   * Helper method to send an alert or notification quickly.
   */
  public async sendAlert(
    renderedMessage: string,
    recipientIdentifier = process.env.TELEGRAM_BROADCAST_CHAT_ID || '@JatayuDisasterAlerts',
    metadata?: TelegramSendParams['metadata']
  ): Promise<TelegramSendResult> {
    return this.send({
      recipientIdentifier,
      renderedMessage,
      metadata,
    });
  }
}

export const telegramService = new TelegramChannelAdapter();
