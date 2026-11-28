// @ts-ignore - node:sqlite is available in Node.js 24 runtime
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
  SmsSubscriber,
  SmsBroadcast,
  SmsDeliveryRecord,
  SmsStats,
} from '../types/sms.types.js';

export class SmsStore {
  private db: any;

  constructor(customDbPath?: string) {
    let finalPath = customDbPath;
    if (!finalPath) {
      const dataDir = path.resolve(process.cwd(), 'data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      finalPath = path.join(dataDir, 'jatayu_sms.db');
    }

    this.db = new DatabaseSync(finalPath);
    this.initSchema();
    this.seedDemoSubscribersIfEmpty();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS sms_subscribers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL UNIQUE,
        district TEXT NOT NULL,
        state TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sms_broadcasts (
        id TEXT PRIMARY KEY,
        stage TEXT NOT NULL,
        cyclone_name TEXT NOT NULL,
        severity TEXT NOT NULL,
        lead_time_hours INTEGER NOT NULL,
        affected_districts TEXT NOT NULL,
        message_en TEXT NOT NULL,
        message_te TEXT NOT NULL,
        message_hi TEXT NOT NULL,
        dispatched_at TEXT NOT NULL,
        total_recipients INTEGER NOT NULL,
        delivered_count INTEGER NOT NULL,
        failed_count INTEGER NOT NULL,
        provider TEXT NOT NULL,
        trigger_source TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sms_delivery_records (
        id TEXT PRIMARY KEY,
        broadcast_id TEXT NOT NULL,
        subscriber_id TEXT,
        recipient_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        district TEXT NOT NULL,
        language TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL,
        sent_at TEXT NOT NULL,
        provider TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_subscribers_district ON sms_subscribers(district);
      CREATE INDEX IF NOT EXISTS idx_delivery_broadcast ON sms_delivery_records(broadcast_id);
      CREATE INDEX IF NOT EXISTS idx_delivery_sent ON sms_delivery_records(sent_at DESC);
    `);
  }

  private seedDemoSubscribersIfEmpty(): void {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM sms_subscribers').get() as { count: number };
    if (row && row.count > 0) return;

    const initialSubscribers: Omit<SmsSubscriber, 'id' | 'createdAt'>[] = [
      { name: 'K. Venkateswarlu (Panchayat Head)', phone: '+91 98480 12345', district: 'Bapatla', state: 'Andhra Pradesh', language: 'te', isActive: true },
      { name: 'S. Ramanathan (Fisheries Lead)', phone: '+91 94441 56789', district: 'Chennai', state: 'Tamil Nadu', language: 'ta', isActive: true },
      { name: 'M. Padmavathi (Primary Health Centre)', phone: '+91 98492 34567', district: 'Nellore', state: 'Andhra Pradesh', language: 'te', isActive: true },
      { name: 'D. Srinivas Rao (Coastal Warden)', phone: '+91 99887 65432', district: 'Machilipatnam', state: 'Andhra Pradesh', language: 'te', isActive: true },
      { name: 'Dr. Ananya Sen (District Collectorate)', phone: '+91 98200 45678', district: 'Mumbai', state: 'Maharashtra', language: 'hi', isActive: true },
      { name: 'T. Rajesh Kumar (Community Volunteer)', phone: '+91 98488 99001', district: 'Visakhapatnam', state: 'Andhra Pradesh', language: 'te', isActive: true },
      { name: 'E. Karunakaran (Relief Coordinator)', phone: '+91 94440 22334', district: 'Tiruvallur', state: 'Tamil Nadu', language: 'en', isActive: true },
      { name: 'Citizen Emergency Desk (Demo)', phone: '+91 90000 00000', district: 'ALL', state: 'India', language: 'en', isActive: true },
    ];

    const stmt = this.db.prepare(`
      INSERT INTO sms_subscribers (id, name, phone, district, state, language, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = new Date().toISOString();
    for (const sub of initialSubscribers) {
      stmt.run(randomUUID(), sub.name, sub.phone, sub.district, sub.state, sub.language, sub.isActive ? 1 : 0, now);
    }
  }

  public getSubscribers(activeOnly = true): SmsSubscriber[] {
    const query = activeOnly
      ? 'SELECT * FROM sms_subscribers WHERE is_active = 1 ORDER BY district ASC, name ASC'
      : 'SELECT * FROM sms_subscribers ORDER BY district ASC, name ASC';
    const rows = this.db.prepare(query).all() as any[];
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      district: r.district,
      state: r.state,
      language: r.language,
      isActive: Boolean(r.is_active),
      createdAt: r.created_at,
    }));
  }

  public getSubscribersByDistricts(districts: string[]): SmsSubscriber[] {
    const all = this.getSubscribers(true);
    if (!districts || districts.length === 0 || districts.includes('ALL')) {
      return all;
    }

    const normDistricts = districts.map((d) => d.trim().toUpperCase());
    return all.filter((s) => {
      const citizenDist = s.district.trim().toUpperCase();
      return citizenDist === 'ALL' || normDistricts.some((nd) => citizenDist.includes(nd) || nd.includes(citizenDist));
    });
  }

  public addSubscriber(sub: {
    name: string;
    phone: string;
    district: string;
    state?: string;
    language?: 'en' | 'te' | 'hi' | 'ta';
  }): SmsSubscriber {
    const id = randomUUID();
    const now = new Date().toISOString();
    const state = sub.state || 'India';
    const language = sub.language || 'en';

    const stmt = this.db.prepare(`
      INSERT INTO sms_subscribers (id, name, phone, district, state, language, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
      ON CONFLICT(phone) DO UPDATE SET
        name = excluded.name,
        district = excluded.district,
        state = excluded.state,
        language = excluded.language,
        is_active = 1
    `);

    stmt.run(id, sub.name.trim(), sub.phone.trim(), sub.district.trim(), state, language, now);

    return {
      id,
      name: sub.name.trim(),
      phone: sub.phone.trim(),
      district: sub.district.trim(),
      state,
      language,
      isActive: true,
      createdAt: now,
    };
  }

  public deleteSubscriber(id: string): boolean {
    const res = this.db.prepare('DELETE FROM sms_subscribers WHERE id = ?').run(id);
    return res.changes > 0;
  }

  public recordBroadcast(broadcast: SmsBroadcast): void {
    const stmt = this.db.prepare(`
      INSERT INTO sms_broadcasts (
        id, stage, cyclone_name, severity, lead_time_hours, affected_districts,
        message_en, message_te, message_hi, dispatched_at, total_recipients,
        delivered_count, failed_count, provider, trigger_source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      broadcast.id,
      broadcast.stage,
      broadcast.cycloneName,
      broadcast.severity,
      broadcast.leadTimeHours,
      JSON.stringify(broadcast.affectedDistricts),
      broadcast.messageEn,
      broadcast.messageTe,
      broadcast.messageHi,
      broadcast.dispatchedAt,
      broadcast.totalRecipients,
      broadcast.deliveredCount,
      broadcast.failedCount,
      broadcast.provider,
      broadcast.triggerSource
    );
  }

  public recordDeliveries(records: SmsDeliveryRecord[]): void {
    const stmt = this.db.prepare(`
      INSERT INTO sms_delivery_records (
        id, broadcast_id, subscriber_id, recipient_name, phone, district,
        language, message, status, sent_at, provider
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const r of records) {
      stmt.run(
        r.id,
        r.broadcastId,
        r.subscriberId || null,
        r.recipientName,
        r.phone,
        r.district,
        r.language,
        r.message,
        r.status,
        r.sentAt,
        r.provider
      );
    }
  }

  public getBroadcasts(limit = 20): SmsBroadcast[] {
    const rows = this.db
      .prepare('SELECT * FROM sms_broadcasts ORDER BY dispatched_at DESC LIMIT ?')
      .all(limit) as any[];

    return rows.map((r) => ({
      id: r.id,
      stage: r.stage,
      cycloneName: r.cyclone_name,
      severity: r.severity,
      leadTimeHours: r.lead_time_hours,
      affectedDistricts: JSON.parse(r.affected_districts || '[]'),
      messageEn: r.message_en,
      messageTe: r.message_te,
      messageHi: r.message_hi,
      dispatchedAt: r.dispatched_at,
      totalRecipients: r.total_recipients,
      deliveredCount: r.delivered_count,
      failedCount: r.failed_count,
      provider: r.provider,
      triggerSource: r.trigger_source,
    }));
  }

  public getRecentDeliveries(limit = 50): SmsDeliveryRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM sms_delivery_records ORDER BY sent_at DESC LIMIT ?')
      .all(limit) as any[];

    return rows.map((r) => ({
      id: r.id,
      broadcastId: r.broadcast_id,
      subscriberId: r.subscriber_id,
      recipientName: r.recipient_name,
      phone: r.phone,
      district: r.district,
      language: r.language,
      message: r.message,
      status: r.status,
      sentAt: r.sent_at,
      provider: r.provider,
    }));
  }

  public getStats(watcherActive: boolean, lastScanTime: string | null): SmsStats {
    const subCount = (this.db.prepare('SELECT COUNT(*) as count FROM sms_subscribers WHERE is_active = 1').get() as any).count || 0;
    const bcastCount = (this.db.prepare('SELECT COUNT(*) as count FROM sms_broadcasts').get() as any).count || 0;
    const deliveredCount = (this.db.prepare("SELECT COUNT(*) as count FROM sms_delivery_records WHERE status = 'DELIVERED'").get() as any).count || 0;

    return {
      totalSubscribers: subCount,
      totalBroadcasts: bcastCount,
      totalMessagesDelivered: deliveredCount,
      watcherActive,
      lastScanTime,
      activeCycloneThreat: false,
    };
  }
}
