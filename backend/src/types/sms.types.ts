export type EarlyWarningStage =
  | 'PRE_WATCH_72H'
  | 'ALERT_48H'
  | 'WARNING_24H'
  | 'LANDFALL_12H'
  | 'IMD_REALTIME';

export type SmsDeliveryStatus = 'DELIVERED' | 'QUEUED' | 'FAILED';

export interface SmsSubscriber {
  id: string;
  name: string;
  phone: string;
  district: string;
  state: string;
  language: 'en' | 'te' | 'hi' | 'ta';
  isActive: boolean;
  createdAt: string;
}

export interface SmsBroadcast {
  id: string;
  stage: EarlyWarningStage;
  cycloneName: string;
  severity: 'ADVISORY' | 'WATCH' | 'WARNING' | 'EMERGENCY';
  leadTimeHours: number;
  affectedDistricts: string[];
  messageEn: string;
  messageTe: string;
  messageHi: string;
  dispatchedAt: string;
  totalRecipients: number;
  deliveredCount: number;
  failedCount: number;
  provider: string;
  triggerSource: 'AUTOMATED_IMD_WATCHER' | 'OPERATOR_EARLY_WARNING_DRILL' | 'MANUAL_DISPATCH';
}

export interface SmsDeliveryRecord {
  id: string;
  broadcastId: string;
  subscriberId?: string;
  recipientName: string;
  phone: string;
  district: string;
  language: string;
  message: string;
  status: SmsDeliveryStatus;
  sentAt: string;
  provider: string;
}

export interface SmsStats {
  totalSubscribers: number;
  totalBroadcasts: number;
  totalMessagesDelivered: number;
  watcherActive: boolean;
  lastScanTime: string | null;
  activeCycloneThreat: boolean;
  activeCycloneName?: string | null;
}
