import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../.env'), quiet: true });
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/academy.db');
const SEED_JSON_PATH = path.resolve(__dirname, '../data/db.json');

const COLLECTIONS = [
  'users',
  'teachers',
  'teacherPayments',
  'batches',
  'students',
  'demos',
  'schedules',
  'attendance',
  'fees',
  'tests',
];

const DEFAULT_TEACHER_PAYMENTS = [
  {
    id: 'tpay-1',
    teacherId: 'tch-1',
    month: 'November 2026',
    amount: 42000,
    status: 'Paid',
    paidDate: '2026-12-01',
    method: 'Bank Transfer',
    notes: 'Physics & Board Test Series batches',
    createdAt: '2026-12-01T15:00:00.000Z',
  },
  {
    id: 'tpay-2',
    teacherId: 'tch-1',
    month: 'December 2026',
    amount: 42000,
    status: 'Pending',
    paidDate: null,
    method: 'Bank Transfer',
    notes: 'Monthly honorarium (scheduled end of month)',
    createdAt: '2026-12-05T15:00:00.000Z',
  },
];

/**
 * Local SQLite (.db) or Cloud PostgreSQL/Supabase backed persistent store.
 */
class Database {
  constructor(dbPath = DEFAULT_DB_PATH, options = {}) {
    this.dbPath = dbPath;
    this.connectionString =
      options.connectionString !== undefined
        ? options.connectionString
        : dbPath === DEFAULT_DB_PATH
          ? process.env.DATABASE_URL || ''
          : '';
    this.isCloud = Boolean(this.connectionString);
    this.isSqlite = !this.isCloud && !String(dbPath).endsWith('.json');
    this.sqlite = null;
    this.pgPool = null;
    this._pgReady = false;
    this._writeQueue = Promise.resolve();
    this.revision = 1;
    this._listeners = new Set();
    this.data = this.isCloud ? this._seedFromJsonTemplate() : this._loadFromDisk();
  }

  async init() {
    if (!this.isCloud || this._pgReady) {
      return this.data;
    }

    const useSsl =
      process.env.DATABASE_SSL === 'false'
        ? false
        : !/localhost|127\.0\.0\.1/i.test(this.connectionString);

    this.pgPool = new Pool({
      connectionString: this.connectionString,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });

    await this.pgPool.query(`
      CREATE TABLE IF NOT EXISTS academy_store (
        key TEXT PRIMARY KEY,
        json JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const { rows } = await this.pgPool.query('SELECT key, json FROM academy_store');
    if (rows.length === 0) {
      const seed = this._seedFromJsonTemplate();
      seed.teacherPaymentsSeeded = true;
      this.data = seed;
      await this._writePostgres();
    } else {
      const loaded = {
        academy: {},
        preferences: {},
      };
      for (const row of rows) {
        if (row.key === 'meta') {
          Object.assign(loaded, row.json || {});
        } else if (COLLECTIONS.includes(row.key)) {
          loaded[row.key] = Array.isArray(row.json) ? row.json : [];
        }
      }
      for (const col of COLLECTIONS) {
        if (!Array.isArray(loaded[col])) {
          loaded[col] = [];
        }
      }
      this.data = loaded;
    }

    this._pgReady = true;
    return this.data;
  }

  async _writePostgres() {
    if (!this.pgPool) return;
    const client = await this.pgPool.connect();
    try {
      await client.query('BEGIN');
      const metaPayload = {
        academy: this.data.academy || {},
        preferences: this.data.preferences || {},
        ...(this.data.teacherPaymentsSeeded ? { teacherPaymentsSeeded: true } : {}),
        ...(this.data.authSecret ? { authSecret: this.data.authSecret } : {}),
      };
      await client.query(
        `INSERT INTO academy_store (key, json, updated_at)
         VALUES ('meta', $1::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET json = EXCLUDED.json, updated_at = NOW()`,
        [JSON.stringify(metaPayload)]
      );
      for (const col of COLLECTIONS) {
        await client.query(
          `INSERT INTO academy_store (key, json, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (key) DO UPDATE SET json = EXCLUDED.json, updated_at = NOW()`,
          [col, JSON.stringify(this.data[col] || [])]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  _ensureDir() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  _initSqliteSchema(conn) {
    conn.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = DELETE;
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT,
        username TEXT,
        email TEXT,
        role TEXT,
        teacherId TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS teachers (
        id TEXT PRIMARY KEY,
        name TEXT,
        phone TEXT,
        email TEXT,
        status TEXT,
        salary REAL,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS teacherPayments (
        id TEXT PRIMARY KEY,
        teacherId TEXT,
        month TEXT,
        amount REAL,
        status TEXT,
        paidDate TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS batches (
        id TEXT PRIMARY KEY,
        name TEXT,
        classLevel TEXT,
        teacherId TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        name TEXT,
        fatherName TEXT,
        classGrade TEXT,
        batchId TEXT,
        parentWhatsapp TEXT,
        monthlyFee REAL,
        discountPercent REAL,
        status TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS demos (
        id TEXT PRIMARY KEY,
        studentName TEXT,
        classGrade TEXT,
        parentWhatsapp TEXT,
        demoStartDate TEXT,
        status TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS schedules (
        id TEXT PRIMARY KEY,
        batchId TEXT,
        teacherId TEXT,
        day TEXT,
        startTime TEXT,
        endTime TEXT,
        subject TEXT,
        room TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS attendance (
        id TEXT PRIMARY KEY,
        batchId TEXT,
        studentId TEXT,
        date TEXT,
        status TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS fees (
        id TEXT PRIMARY KEY,
        studentId TEXT,
        month TEXT,
        netPayable REAL,
        status TEXT,
        receiptNo TEXT,
        json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tests (
        id TEXT PRIMARY KEY,
        title TEXT,
        batchId TEXT,
        subject TEXT,
        date TEXT,
        totalMarks REAL,
        json TEXT NOT NULL
      );
    `);

    const ensureColumn = (table, column, definition) => {
      const cols = conn.prepare(`PRAGMA table_info(${table})`).all();
      if (!cols.some((c) => c.name === column)) {
        conn.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      }
    };
    ensureColumn('users', 'username', 'TEXT');
    ensureColumn('teachers', 'salary', 'REAL');
  }

  _seedFromJsonTemplate() {
    if (!fs.existsSync(SEED_JSON_PATH)) {
      return {
        academy: {
          name: 'Lumen Scholars Academy',
          tagline: 'Learn with Confidence',
          address: 'Street 4, Lalkurti, Rawalpindi',
          timings: '4:00 PM – 8:00 PM (Mon–Sat)',
          principal: 'Huma Sultan',
          phone: '0300-5501122',
        },
        preferences: {
          themePreset: 'lumen',
          compactMode: false,
          showBatchPanel: true,
          showFeesPanel: true,
          showTestsPanel: true,
          darkMode: false,
        },
        users: [],
        teachers: [],
        teacherPayments: [],
        batches: [],
        students: [],
        demos: [],
        schedules: [],
        attendance: [],
        fees: [],
        tests: [],
      };
    }
    const parsed = JSON.parse(fs.readFileSync(SEED_JSON_PATH, 'utf-8'));
    parsed.users = Array.isArray(parsed.users)
      ? parsed.users.filter((u) => typeof u?.passwordHash === 'string' && u.passwordHash.startsWith('scrypt:'))
      : [];
    parsed.teacherPayments = Array.isArray(parsed.teacherPayments)
      ? parsed.teacherPayments
      : DEFAULT_TEACHER_PAYMENTS;
    return parsed;
  }

  _loadFromSqlite() {
    this._ensureDir();
    const isNewFile = !fs.existsSync(this.dbPath) || fs.statSync(this.dbPath).size === 0;
    this.sqlite = new DatabaseSync(this.dbPath);
    this._initSqliteSchema(this.sqlite);

    const metaRows = this.sqlite.prepare('SELECT key, json FROM meta').all();
    if (isNewFile || metaRows.length === 0) {
      const seed = this._seedFromJsonTemplate();
      seed.teacherPaymentsSeeded = true;
      this.data = seed;
      this.persist();
      return seed;
    }

    const loaded = {
      academy: {},
      preferences: {},
    };
    for (const row of metaRows) {
      loaded[row.key] = JSON.parse(row.json);
    }
    for (const col of COLLECTIONS) {
      const rows = this.sqlite.prepare(`SELECT json FROM ${col}`).all();
      loaded[col] = rows.map((r) => JSON.parse(r.json));
    }

    return loaded;
  }

  _loadFromDisk() {
    if (this.isSqlite) {
      return this._loadFromSqlite();
    }
    if (!fs.existsSync(this.dbPath)) {
      throw new Error(`Database file not found at ${this.dbPath}`);
    }
    const raw = fs.readFileSync(this.dbPath, 'utf-8');
    return JSON.parse(raw);
  }

  _writeSqlite() {
    if (!this.sqlite) {
      this.sqlite = new DatabaseSync(this.dbPath);
      this._initSqliteSchema(this.sqlite);
    }
    this.sqlite.exec('BEGIN IMMEDIATE');
    try {
      const upsertMeta = this.sqlite.prepare(
        'INSERT INTO meta (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json'
      );
      upsertMeta.run('academy', JSON.stringify(this.data.academy || {}));
      upsertMeta.run('preferences', JSON.stringify(this.data.preferences || {}));
      if (this.data.teacherPaymentsSeeded) {
        upsertMeta.run('teacherPaymentsSeeded', JSON.stringify(true));
      }
      if (this.data.authSecret) {
        upsertMeta.run('authSecret', JSON.stringify(this.data.authSecret));
      }

      for (const col of COLLECTIONS) {
        this.sqlite.exec(`DELETE FROM ${col}`);
        const items = this.data[col] || [];
        if (col === 'users') {
          const ins = this.sqlite.prepare(
            'INSERT INTO users (id, name, username, email, role, teacherId, json) VALUES (?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.name || '',
              it.username || '',
              it.email || '',
              it.role || '',
              it.teacherId || '',
              JSON.stringify(it)
            );
          }
        } else if (col === 'teachers') {
          const ins = this.sqlite.prepare(
            'INSERT INTO teachers (id, name, phone, email, status, salary, json) VALUES (?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(it.id, it.name || '', it.phone || '', it.email || '', it.status || '', Number(it.salary) || 0, JSON.stringify(it));
          }
        } else if (col === 'teacherPayments') {
          const ins = this.sqlite.prepare(
            'INSERT INTO teacherPayments (id, teacherId, month, amount, status, paidDate, json) VALUES (?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.teacherId || '',
              it.month || '',
              Number(it.amount) || 0,
              it.status || 'Paid',
              it.paidDate || '',
              JSON.stringify(it)
            );
          }
        } else if (col === 'batches') {
          const ins = this.sqlite.prepare(
            'INSERT INTO batches (id, name, classLevel, teacherId, json) VALUES (?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.name || '',
              it.classLevel || '',
              it.teacherId || '',
              JSON.stringify(it)
            );
          }
        } else if (col === 'students') {
          const ins = this.sqlite.prepare(
            'INSERT INTO students (id, name, fatherName, classGrade, batchId, parentWhatsapp, monthlyFee, discountPercent, status, json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.name || '',
              it.fatherName || '',
              it.classGrade || '',
              it.batchId || '',
              it.parentWhatsapp || '',
              Number(it.monthlyFee) || 0,
              Number(it.discountPercent) || 0,
              it.status || 'Active',
              JSON.stringify(it)
            );
          }
        } else if (col === 'demos') {
          const ins = this.sqlite.prepare(
            'INSERT INTO demos (id, studentName, classGrade, parentWhatsapp, demoStartDate, status, json) VALUES (?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.studentName || '',
              it.classGrade || '',
              it.parentWhatsapp || '',
              it.demoStartDate || '',
              it.status || '',
              JSON.stringify(it)
            );
          }
        } else if (col === 'schedules') {
          const ins = this.sqlite.prepare(
            'INSERT INTO schedules (id, batchId, teacherId, day, startTime, endTime, subject, room, json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.batchId || '',
              it.teacherId || '',
              it.day || '',
              it.startTime || '',
              it.endTime || '',
              it.subject || '',
              it.room || '',
              JSON.stringify(it)
            );
          }
        } else if (col === 'attendance') {
          const ins = this.sqlite.prepare(
            'INSERT INTO attendance (id, batchId, studentId, date, status, json) VALUES (?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(it.id, it.batchId || '', it.studentId || '', it.date || '', it.status || '', JSON.stringify(it));
          }
        } else if (col === 'fees') {
          const ins = this.sqlite.prepare(
            'INSERT INTO fees (id, studentId, month, netPayable, status, receiptNo, json) VALUES (?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.studentId || '',
              it.month || '',
              Number(it.netPayable) || 0,
              it.status || '',
              it.receiptNo || '',
              JSON.stringify(it)
            );
          }
        } else if (col === 'tests') {
          const ins = this.sqlite.prepare(
            'INSERT INTO tests (id, title, batchId, subject, date, totalMarks, json) VALUES (?, ?, ?, ?, ?, ?, ?)'
          );
          for (const it of items) {
            ins.run(
              it.id,
              it.title || '',
              it.batchId || '',
              it.subject || '',
              it.date || '',
              Number(it.totalMarks) || 0,
              JSON.stringify(it)
            );
          }
        }
      }
      this.sqlite.exec('COMMIT');
    } catch (err) {
      this.sqlite.exec('ROLLBACK');
      throw err;
    }
  }

  getRevision() {
    return this.revision;
  }

  getAuthSecret() {
    if (typeof this.data?.authSecret === 'string' && this.data.authSecret.length >= 32) {
      return this.data.authSecret;
    }
    const secret = crypto.randomBytes(32).toString('hex');
    this.data.authSecret = secret;
    this.persist();
    return secret;
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  _notifyListeners() {
    const payload = {
      revision: this.revision,
      timestamp: Date.now(),
    };
    for (const listener of this._listeners) {
      try {
        listener(payload);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  persist() {
    if (this.isCloud) {
      this._writeQueue = this._writeQueue
        .then(() => this._writePostgres())
        .catch((err) => {
          console.error('Failed to persist to cloud PostgreSQL:', err);
        });
    } else {
      this._ensureDir();
      if (this.isSqlite) {
        this._writeSqlite();
      } else {
        fs.writeFileSync(this.dbPath, JSON.stringify(this.data, null, 2), 'utf-8');
      }
    }
    this.revision += 1;
    this._notifyListeners();
  }

  async flush() {
    await this._writeQueue;
  }

  async reload() {
    if (this.isCloud) {
      this._pgReady = false;
      return this.init();
    }
    this.data = this._loadFromDisk();
    return this.data;
  }

  async close() {
    if (this.sqlite) {
      this.sqlite.close();
      this.sqlite = null;
    }
    await this.flush();
    if (this.pgPool) {
      await this.pgPool.end();
      this.pgPool = null;
      this._pgReady = false;
    }
  }

  generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 7);
    return `${prefix}-${Date.now().toString(36)}-${rand}`;
  }

  getAll(collection) {
    return this.data[collection] || [];
  }

  getById(collection, id) {
    return (this.data[collection] || []).find((item) => item.id === id) || null;
  }

  create(collection, record, prefix = 'id') {
    if (!this.data[collection]) {
      this.data[collection] = [];
    }
    const item = {
      id: record.id || this.generateId(prefix),
      ...record,
    };
    this.data[collection].push(item);
    this.persist();
    return item;
  }

  update(collection, id, updates) {
    const list = this.data[collection] || [];
    const index = list.findIndex((item) => item.id === id);
    if (index === -1) return null;
    const updated = { ...list[index], ...updates, id };
    list[index] = updated;
    this.persist();
    return updated;
  }

  remove(collection, id) {
    const list = this.data[collection] || [];
    const index = list.findIndex((item) => item.id === id);
    if (index === -1) return null;
    const [removed] = list.splice(index, 1);
    this.persist();
    return removed;
  }
}

export const db = new Database();
export { Database };
