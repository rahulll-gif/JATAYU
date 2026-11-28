// @ts-ignore - node:sqlite is available in Node.js 24 runtime
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';

export interface FcmDeviceToken {
  id: string;
  token: string;
  username: string | null;
  userAgent: string | null;
  subscribedTopics: string[];
  isActive: boolean;
  registeredAt: string;
  lastSeenAt: string | null;
}

export interface FcmTopicSubscription {
  id: string;
  deviceId: string;
  topic: string;
  subscribedAt: string;
}

export interface FcmTokenStats {
  totalTokens: number;
  activeTokens: number;
  demoTopicDeviceCount: number;
}

export class FcmTokenStore {
  private db: any;

  constructor(customDbPath?: string) {
    let finalPath = customDbPath;
    if (!finalPath) {
      const dataDir = path.resolve(process.cwd(), 'data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      finalPath = path.join(dataDir, 'jatayu_fcm.db');
    }

    this.db = new DatabaseSync(finalPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS fcm_device_tokens (
        id TEXT PRIMARY KEY,
        token TEXT NOT NULL UNIQUE,
        username TEXT,
        user_agent TEXT,
        subscribed_topics TEXT NOT NULL DEFAULT '[]',
        is_active INTEGER NOT NULL DEFAULT 1,
        registered_at TEXT NOT NULL,
        last_seen_at TEXT
      );

      CREATE TABLE IF NOT EXISTS fcm_topic_subscriptions (
        id TEXT PRIMARY KEY,
        device_id TEXT NOT NULL,
        topic TEXT NOT NULL,
        subscribed_at TEXT NOT NULL,
        FOREIGN KEY (device_id) REFERENCES fcm_device_tokens(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_fcm_tokens_token ON fcm_device_tokens(token);
      CREATE INDEX IF NOT EXISTS idx_fcm_tokens_active ON fcm_device_tokens(is_active);
      CREATE INDEX IF NOT EXISTS idx_fcm_subscriptions_topic ON fcm_topic_subscriptions(topic);
      CREATE INDEX IF NOT EXISTS idx_fcm_subscriptions_device ON fcm_topic_subscriptions(device_id);
    `);
  }

  public registerToken(params: {
    token: string;
    username: string | null;
    userAgent: string | null;
  }): FcmDeviceToken {
    const existing = this.db.prepare('SELECT * FROM fcm_device_tokens WHERE token = ?').get(params.token) as any;

    const now = new Date().toISOString();

    if (existing) {
      this.db.prepare(`
        UPDATE fcm_device_tokens
        SET username = ?, user_agent = ?, is_active = 1, last_seen_at = ?
        WHERE token = ?
      `).run(params.username, params.userAgent, now, params.token);

      const updated = this.getTokenById(existing.id);
      if (!updated) {
        throw new Error('Failed to retrieve updated device token.');
      }
      return updated;
    }

    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO fcm_device_tokens (id, token, username, user_agent, subscribed_topics, is_active, registered_at, last_seen_at)
      VALUES (?, ?, ?, ?, '[]', 1, ?, ?)
    `).run(id, params.token, params.username, params.userAgent, now, now);

    return this.getTokenById(id)!;
  }

  public getTokenById(id: string): FcmDeviceToken | null {
    const row = this.db.prepare('SELECT * FROM fcm_device_tokens WHERE id = ?').get(id) as any;
    if (!row) return null;
    return this.mapRow(row);
  }

  public getTokenByToken(token: string): FcmDeviceToken | null {
    const row = this.db.prepare('SELECT * FROM fcm_device_tokens WHERE token = ?').get(token) as any;
    if (!row) return null;
    return this.mapRow(row);
  }

  public deactivateToken(token: string): boolean {
    const res = this.db.prepare('UPDATE fcm_device_tokens SET is_active = 0 WHERE token = ?').run(token);
    return res.changes > 0;
  }

  public deleteToken(token: string): boolean {
    const res = this.db.prepare('DELETE FROM fcm_device_tokens WHERE token = ?').run(token);
    return res.changes > 0;
  }

  public getActiveTokens(): FcmDeviceToken[] {
    const rows = this.db
      .prepare('SELECT * FROM fcm_device_tokens WHERE is_active = 1 ORDER BY registered_at DESC')
      .all() as any[];
    return rows.map((r) => this.mapRow(r));
  }

  public getTokensForTopic(topic: string): string[] {
    const rows = this.db
      .prepare(`
        SELECT t.token
        FROM fcm_device_tokens t
        INNER JOIN fcm_topic_subscriptions s ON s.device_id = t.id
        WHERE s.topic = ? AND t.is_active = 1
      `)
      .all(topic) as any[];
    return rows.map((r) => r.token);
  }

  public isSubscribedToTopic(deviceId: string, topic: string): boolean {
    const row = this.db
      .prepare('SELECT 1 FROM fcm_topic_subscriptions WHERE device_id = ? AND topic = ?')
      .get(deviceId, topic) as any;
    return Boolean(row);
  }

  public subscribeToTopic(deviceId: string, topic: string): void {
    if (this.isSubscribedToTopic(deviceId, topic)) return;

    const id = randomUUID();
    const now = new Date().toISOString();

    this.db.prepare(`
      INSERT INTO fcm_topic_subscriptions (id, device_id, topic, subscribed_at)
      VALUES (?, ?, ?, ?)
    `).run(id, deviceId, topic, now);

    this.addTopicToDevice(deviceId, topic);
  }

  public unsubscribeFromTopic(deviceId: string, topic: string): void {
    this.db.prepare('DELETE FROM fcm_topic_subscriptions WHERE device_id = ? AND topic = ?').run(deviceId, topic);
    this.removeTopicFromDevice(deviceId, topic);
  }

  public getTopicSubscriptionCount(topic: string): number {
    const row = this.db
      .prepare('SELECT COUNT(DISTINCT device_id) as count FROM fcm_topic_subscriptions WHERE topic = ?')
      .get(topic) as { count: number };
    return row?.count || 0;
  }

  public getStats(): FcmTokenStats {
    const totalRow = this.db.prepare('SELECT COUNT(*) as count FROM fcm_device_tokens').get() as { count: number };
    const activeRow = this.db
      .prepare("SELECT COUNT(*) as count FROM fcm_device_tokens WHERE is_active = 1")
      .get() as { count: number };
    const demoCount = this.getTopicSubscriptionCount('jatayu_demo_alerts');

    return {
      totalTokens: totalRow?.count || 0,
      activeTokens: activeRow?.count || 0,
      demoTopicDeviceCount: demoCount,
    };
  }

  public markTokenSeen(token: string): void {
    this.db.prepare('UPDATE fcm_device_tokens SET last_seen_at = ? WHERE token = ?').run(
      new Date().toISOString(),
      token
    );
  }

  private addTopicToDevice(deviceId: string, topic: string): void {
    const row = this.db.prepare('SELECT subscribed_topics FROM fcm_device_tokens WHERE id = ?').get(
      deviceId
    ) as any;
    if (!row) return;

    let topics: string[] = [];
    try {
      topics = JSON.parse(row.subscribed_topics || '[]');
    } catch {
      topics = [];
    }

    if (!topics.includes(topic)) {
      topics.push(topic);
      this.db.prepare('UPDATE fcm_device_tokens SET subscribed_topics = ? WHERE id = ?').run(
        JSON.stringify(topics),
        deviceId
      );
    }
  }

  private removeTopicFromDevice(deviceId: string, topic: string): void {
    const row = this.db.prepare('SELECT subscribed_topics FROM fcm_device_tokens WHERE id = ?').get(
      deviceId
    ) as any;
    if (!row) return;

    let topics: string[] = [];
    try {
      topics = JSON.parse(row.subscribed_topics || '[]');
    } catch {
      topics = [];
    }

    topics = topics.filter((t) => t !== topic);
    this.db.prepare('UPDATE fcm_device_tokens SET subscribed_topics = ? WHERE id = ?').run(
      JSON.stringify(topics),
      deviceId
    );
  }

  private mapRow(row: any): FcmDeviceToken {
    return {
      id: row.id,
      token: row.token,
      username: row.username || null,
      userAgent: row.user_agent || null,
      subscribedTopics: (() => {
        try {
          return JSON.parse(row.subscribed_topics || '[]');
        } catch {
          return [];
        }
      })(),
      isActive: Boolean(row.is_active),
      registeredAt: row.registered_at,
      lastSeenAt: row.last_seen_at || null,
    };
  }
}

export const fcmTokenStore = new FcmTokenStore();
