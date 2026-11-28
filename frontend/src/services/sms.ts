import { fetchJson } from './api';
import {
  SmsSubscriber,
  SmsBroadcast,
  SmsDeliveryRecord,
  SmsStats,
  EarlyWarningStage,
} from '../types';

export async function getSmsStats(): Promise<SmsStats> {
  return fetchJson<SmsStats>('/sms/stats');
}

export async function getSmsSubscribers(): Promise<{ subscribers: SmsSubscriber[]; count: number }> {
  return fetchJson<{ subscribers: SmsSubscriber[]; count: number }>('/sms/subscribers');
}

export async function addSmsSubscriber(sub: {
  name: string;
  phone: string;
  district: string;
  state?: string;
  language?: 'en' | 'te' | 'hi' | 'ta';
}): Promise<{ message: string; subscriber: SmsSubscriber }> {
  return fetchJson<{ message: string; subscriber: SmsSubscriber }>('/sms/subscribers', {
    method: 'POST',
    body: JSON.stringify(sub),
  });
}

export async function deleteSmsSubscriber(id: string): Promise<{ message: string }> {
  return fetchJson<{ message: string }>(`/sms/subscribers/${id}`, {
    method: 'DELETE',
  });
}

export async function getSmsBroadcasts(limit = 20): Promise<{ broadcasts: SmsBroadcast[] }> {
  return fetchJson<{ broadcasts: SmsBroadcast[] }>(`/sms/broadcasts?limit=${limit}`);
}

export async function getRecentSmsDeliveries(limit = 50): Promise<{ deliveries: SmsDeliveryRecord[] }> {
  return fetchJson<{ deliveries: SmsDeliveryRecord[] }>(`/sms/recent-deliveries?limit=${limit}`);
}

export async function triggerCycloneStage(params: {
  stage: EarlyWarningStage;
  cycloneName?: string;
  affectedDistricts?: string[];
  customMessage?: string;
}): Promise<{ success: boolean; message: string; broadcast: SmsBroadcast }> {
  return fetchJson<{ success: boolean; message: string; broadcast: SmsBroadcast }>('/sms/trigger-cyclone-stage', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function toggleSmsWatcher(active: boolean): Promise<{ watcherActive: boolean }> {
  return fetchJson<{ watcherActive: boolean }>('/sms/watcher/toggle', {
    method: 'POST',
    body: JSON.stringify({ active }),
  });
}

export async function scanSmsWatcherNow(): Promise<{ success: boolean; result: any }> {
  return fetchJson<{ success: boolean; result: any }>('/sms/watcher/scan-now', {
    method: 'POST',
  });
}

export async function sendDirectSms(params: {
  phone: string;
  message: string;
  recipientName?: string;
  district?: string;
  language?: 'en' | 'te' | 'hi' | 'ta';
}): Promise<{
  success: boolean;
  message: string;
  provider: string;
  delivery: SmsDeliveryRecord;
  note?: string;
}> {
  return fetchJson<{
    success: boolean;
    message: string;
    provider: string;
    delivery: SmsDeliveryRecord;
    note?: string;
  }>('/sms/send-direct', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function getSmsGatewayStatus(): Promise<{
  activeProvider: string;
  hasTextBee: boolean;
  hasTelegram: boolean;
}> {
  return fetchJson<{
    activeProvider: string;
    hasTextBee: boolean;
    hasTelegram: boolean;
  }>('/sms/gateway-status');
}

export async function configureSmsGateway(config: {
  textbeeApiKey?: string;
  textbeeDeviceId?: string;
}): Promise<{
  success: boolean;
  message: string;
  status: {
    activeProvider: string;
    hasTextBee: boolean;
    hasTelegram: boolean;
  };
}> {
  return fetchJson<{
    success: boolean;
    message: string;
    status: {
      activeProvider: string;
      hasTextBee: boolean;
      hasTelegram: boolean;
    };
  }>('/sms/gateway-config', {
    method: 'POST',
    body: JSON.stringify(config),
  });
}

export async function checkTextBeeDevice(): Promise<{
  success: boolean;
  deviceId?: string;
  deviceName?: string;
  enabled?: boolean;
  online?: boolean;
  lastHeartbeat?: string;
  error?: string;
}> {
  return fetchJson<{
    success: boolean;
    deviceId?: string;
    deviceName?: string;
    enabled?: boolean;
    online?: boolean;
    lastHeartbeat?: string;
    error?: string;
  }>('/sms/textbee-device');
}

export async function sendDemoSms(message: string): Promise<{
  success: boolean;
  totalRecipients: number;
  accepted: number;
  failed: number;
  results: Array<{ phone: string; name: string; accepted: boolean; messageId?: string; error?: string }>;
}> {
  return fetchJson<{
    success: boolean;
    totalRecipients: number;
    accepted: number;
    failed: number;
    results: Array<{ phone: string; name: string; accepted: boolean; messageId?: string; error?: string }>;
  }>('/sms/send-demo', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}
