import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

const DB_NAME = 'lendautomate.db';
const DB_VERSION = 1;

export interface Deal {
  id: number;
  loanNumber: string;
  borrowerFirstName: string;
  borrowerLastName: string;
  borrowerEmail: string;
  borrowerPhone?: string;
  loanAmount: number;
  interestRate?: number;
  termMonths?: number;
  ltv?: number;
  propertyType?: string;
  propertyAddress?: string;
  propertyCity?: string;
  propertyState?: string;
  propertyZip?: string;
  stage: 'application' | 'underwriting' | 'approved' | 'funded' | 'closed';
  status: 'pipeline' | 'underwriting' | 'approved' | 'funded' | 'closed';
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  isLocalOnly: boolean;
}

export interface DealCondition {
  id: number;
  dealId: number;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high';
  dueDate?: number;
  satisfiedAt?: number;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  isLocalOnly: boolean;
}

export interface DealNote {
  id: number;
  dealId: number;
  content: string;
  photoUrls?: string[];
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
  isLocalOnly: boolean;
}

export interface SyncQueue {
  id: number;
  entityType: 'deal' | 'condition' | 'note';
  entityId: number;
  operation: 'create' | 'update' | 'delete';
  payload: Record<string, any>;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
  retryCount: number;
  lastError?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SyncStatus {
  id: number;
  lastSyncAt?: number;
  isSyncing: boolean;
  pendingCount: number;
  failedCount: number;
  lastError?: string;
}

let db: SQLite.SQLiteDatabase | null = null;

/**
 * Initialize database connection
 */
export async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (db) {
    return db;
  }

  try {
    db = await SQLite.openDatabaseAsync(DB_NAME);
    await createTables();
    return db;
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}

/**
 * Get database instance
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    return initializeDatabase();
  }
  return db;
}

/**
 * Create all tables
 */
async function createTables(): Promise<void> {
  if (!db) throw new Error('Database not initialized');

  try {
    // Deals table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS deals (
        id INTEGER PRIMARY KEY,
        loanNumber TEXT UNIQUE NOT NULL,
        borrowerFirstName TEXT NOT NULL,
        borrowerLastName TEXT NOT NULL,
        borrowerEmail TEXT NOT NULL,
        borrowerPhone TEXT,
        loanAmount REAL NOT NULL,
        interestRate REAL,
        termMonths INTEGER,
        ltv REAL,
        propertyType TEXT,
        propertyAddress TEXT,
        propertyCity TEXT,
        propertyState TEXT,
        propertyZip TEXT,
        stage TEXT NOT NULL,
        status TEXT NOT NULL,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        syncedAt INTEGER,
        isLocalOnly INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_deals_status ON deals(status);
      CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
      CREATE INDEX IF NOT EXISTS idx_deals_isLocalOnly ON deals(isLocalOnly);
    `);

    // Deal conditions table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS deal_conditions (
        id INTEGER PRIMARY KEY,
        dealId INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        priority TEXT NOT NULL,
        dueDate INTEGER,
        satisfiedAt INTEGER,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        syncedAt INTEGER,
        isLocalOnly INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_conditions_dealId ON deal_conditions(dealId);
      CREATE INDEX IF NOT EXISTS idx_conditions_priority ON deal_conditions(priority);
      CREATE INDEX IF NOT EXISTS idx_conditions_isLocalOnly ON deal_conditions(isLocalOnly);
    `);

    // Deal notes table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS deal_notes (
        id INTEGER PRIMARY KEY,
        dealId INTEGER NOT NULL,
        content TEXT NOT NULL,
        photoUrls TEXT,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        syncedAt INTEGER,
        isLocalOnly INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_notes_dealId ON deal_notes(dealId);
      CREATE INDEX IF NOT EXISTS idx_notes_isLocalOnly ON deal_notes(isLocalOnly);
    `);

    // Sync queue table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY,
        entityType TEXT NOT NULL,
        entityId INTEGER NOT NULL,
        operation TEXT NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL,
        retryCount INTEGER NOT NULL DEFAULT 0,
        lastError TEXT,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON sync_queue(status);
      CREATE INDEX IF NOT EXISTS idx_sync_queue_entityType ON sync_queue(entityType);
      CREATE INDEX IF NOT EXISTS idx_sync_queue_createdAt ON sync_queue(createdAt);
    `);

    // Sync status table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS sync_status (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        lastSyncAt INTEGER,
        isSyncing INTEGER NOT NULL DEFAULT 0,
        pendingCount INTEGER NOT NULL DEFAULT 0,
        failedCount INTEGER NOT NULL DEFAULT 0,
        lastError TEXT
      );
      INSERT OR IGNORE INTO sync_status (id) VALUES (1);
    `);

    console.log('Database tables created successfully');
  } catch (error) {
    console.error('Failed to create tables:', error);
    throw error;
  }
}

/**
 * Close database connection
 */
export async function closeDatabase(): Promise<void> {
  if (db) {
    try {
      await db.closeAsync();
      db = null;
    } catch (error) {
      console.error('Failed to close database:', error);
    }
  }
}

/**
 * Clear all data from database
 */
export async function clearDatabase(): Promise<void> {
  if (!db) throw new Error('Database not initialized');

  try {
    await db.execAsync(`
      DELETE FROM deal_notes;
      DELETE FROM deal_conditions;
      DELETE FROM deals;
      DELETE FROM sync_queue;
      UPDATE sync_status SET lastSyncAt = NULL, isSyncing = 0, pendingCount = 0, failedCount = 0, lastError = NULL;
    `);
    console.log('Database cleared successfully');
  } catch (error) {
    console.error('Failed to clear database:', error);
    throw error;
  }
}

/**
 * Get database size in bytes
 */
export async function getDatabaseSize(): Promise<number> {
  if (!db) throw new Error('Database not initialized');

  try {
    // This is a rough estimate - actual size may vary
    const result = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM deals'
    );
    return (result?.count || 0) * 1024; // Rough estimate: ~1KB per deal
  } catch (error) {
    console.error('Failed to get database size:', error);
    return 0;
  }
}
