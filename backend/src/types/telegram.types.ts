export interface TelegramMessageMetadata {
  source?: 'OFFICIAL_IMD' | 'DEMO_DATA' | 'CONTROLLED_DEMO' | 'SYSTEM_TEST' | string;
  severity?: 'EMERGENCY' | 'WARNING' | 'WATCH' | 'ADVISORY' | 'INFO' | string;
  headline?: string;
  isRoutine?: boolean;
  isSimulated?: boolean;
  dataTimestamp?: string;
  sourceAttribution?: string;
  recommendedActions?: string[];
  [key: string]: any;
}

export interface TelegramSendParams {
  deliveryId?: string;
  alertId?: string;
  alertVersion?: number;
  recipientIdentifier: string;
  renderedMessage: string;
  metadata?: TelegramMessageMetadata;
  idempotencyKey?: string;
  isSimulation?: boolean;
}

export interface TelegramSendResult {
  outcome: 'ACCEPTED' | 'SIMULATED' | 'FAILED_PERMANENT' | 'FAILED_RETRYABLE';
  providerMessageId?: string | null;
  durationMs: number;
  errorCode?: string;
  errorMessage?: string;
  rawResponse?: any;
}

export interface TelegramClient {
  sendMessage(params: {
    chat_id: string;
    text: string;
    disable_web_page_preview?: boolean;
  }): Promise<any>;
}

export interface TelegramAdapterOptions {
  botToken?: string;
  apiBase?: string;
  client?: TelegramClient;
  fetchFn?: typeof fetch;
}
