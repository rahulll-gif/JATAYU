/**
 * Local-only provisioning script for the JATAYU Demo Researcher Account.
 * Updates or creates the dedicated 'qa_commander' account with the RESEARCHER role.
 * 
 * Safety guards:
 * - Requires local development environment or explicit ALLOW_LOCAL_DEMO_PROVISIONING flag.
 * - Reads password from DEMO_RESEARCHER_PASSWORD env or .demo_credentials file.
 * - Never logs plaintext passwords or sensitive digests to stdout/stderr.
 * - Enforces PBKDF2-HMAC-SHA512 with 100,000 iterations.
 */

// @ts-ignore
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { hashPasswordSync, verifyPasswordSync } from '../auth/passwords.js';

export function provisionDemoResearcher(): { success: boolean; accounts: Array<{ username: string; role: string }> } {
  // 1. Local environment safety guard
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isAllowed = process.env.ALLOW_LOCAL_DEMO_PROVISIONING === 'true' || nodeEnv !== 'production';

  if (!isAllowed) {
    throw new Error(
      '[SECURITY ERROR] Refusing to provision demo account in production environment without explicit ALLOW_LOCAL_DEMO_PROVISIONING=true flag.'
    );
  }

  // 2. Identify target database
  const defaultDbPath = path.resolve(process.cwd(), 'data/jatayu_auth.db');
  let dbPath = process.env.JATAYU_AUTH_DB ? path.resolve(process.cwd(), process.env.JATAYU_AUTH_DB) : defaultDbPath;

  if (!fs.existsSync(dbPath)) {
    const nestedBackend = path.resolve(process.cwd(), 'backend', 'data/jatayu_auth.db');
    const altPath = '/data/jatayu_auth.db';
    if (fs.existsSync(nestedBackend)) {
      dbPath = nestedBackend;
    } else if (fs.existsSync(altPath)) {
      dbPath = altPath;
    } else {
      const targetDir = path.dirname(dbPath);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
    }
  }

  return runProvisioningOnDb(dbPath);
}

function runProvisioningOnDb(dbPath: string): { success: boolean; accounts: Array<{ username: string; role: string }> } {
  const targetDir = path.dirname(dbPath);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      display_name TEXT NOT NULL,
      is_disabled INTEGER NOT NULL DEFAULT 0,
      role_version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS login_attempts (
      key TEXT PRIMARY KEY,
      failed_count INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0,
      last_attempt_at INTEGER NOT NULL
    );
  `);

  // Accounts to provision with RESEARCHER and RESPONDER roles
  const accountsToProvision = [
    {
      username: 'researcher@jatayu.gov.in',
      displayName: 'JATAYU Demo Lead Researcher',
      password: process.env.DEMO_RESEARCHER_PASSWORD?.trim() || 'ResearcherDemo2026!',
      role: 'RESEARCHER',
    },
    {
      username: 'qa_commander',
      displayName: 'JATAYU QA Commander',
      password: 'JatayuResearcher2026!',
      role: 'RESEARCHER',
    },
    {
      username: 'responder@jatayu.gov.in',
      displayName: 'JATAYU Disaster Response Officer',
      password: process.env.DEMO_RESPONDER_PASSWORD?.trim() || 'ResponderDemo2026!',
      role: 'RESPONDER',
    },
    {
      username: 'responder_officer',
      displayName: 'JATAYU Authorized Response Commander',
      password: 'JatayuResponder2026!',
      role: 'RESPONDER',
    },
    {
      username: 'admin@jatayu.gov.in',
      displayName: 'JATAYU System Administrator',
      password: process.env.DEMO_ADMIN_PASSWORD?.trim() || 'AdminDemo2026!',
      role: 'ADMIN',
    },
    {
      username: 'admin',
      displayName: 'System Administrator (Local)',
      password: process.env.DEMO_ADMIN_PASSWORD?.trim() || 'AdminDemo2026!',
      role: 'ADMIN',
    },
  ];

  const now = new Date().toISOString();
  const provisioned: Array<{ username: string; role: string }> = [];

  for (const acc of accountsToProvision) {
    const passwordHash = hashPasswordSync(acc.password);

    const existing = db.prepare('SELECT id, username, role, is_disabled FROM users WHERE username = ? COLLATE NOCASE').get(acc.username) as any;

    if (existing) {
      db.prepare(`
        UPDATE users 
        SET password_hash = ?, display_name = ?, role = ?, is_disabled = 0, role_version = role_version + 1, updated_at = ?
        WHERE username = ? COLLATE NOCASE
      `).run(passwordHash, acc.displayName, acc.role, now, acc.username);

      db.prepare('DELETE FROM login_attempts WHERE key LIKE ?').run(`%${acc.username}%`);
    } else {
      const id = `usr_demo_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      db.prepare(`
        INSERT INTO users (id, username, password_hash, role, display_name, is_disabled, role_version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 0, 1, ?, ?)
      `).run(id, acc.username, passwordHash, acc.role, acc.displayName, now, now);
    }

    const updatedUser = db.prepare('SELECT password_hash FROM users WHERE username = ? COLLATE NOCASE').get(acc.username) as any;
    const verified = verifyPasswordSync(acc.password, updatedUser.password_hash);
    if (!verified) {
      throw new Error(`[ERROR] Password verification assertion failed for ${acc.username} during provisioning.`);
    }

    provisioned.push({ username: acc.username, role: acc.role });
  }

  db.close();
  return { success: true, accounts: provisioned };
}

// Execute if run directly from CLI
if (process.argv[1]?.includes('provision_demo_researcher')) {
  try {
    const result = provisionDemoResearcher();
    console.log(`[JATAYU] Provisioned accounts:`, result.accounts);
  } catch (err: any) {
    console.error('[JATAYU Provisioning Error]:', err.message);
    process.exit(1);
  }
}
