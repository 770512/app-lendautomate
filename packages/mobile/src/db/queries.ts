import { getDatabase } from './database';
import type { Deal, DealCondition, DealNote, SyncQueue, SyncStatus } from './database';

// ─── DEALS QUERIES ────────────────────────────────────────────────────────

export async function insertDeal(deal: Omit<Deal, 'id'>): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO deals (
      loanNumber, borrowerFirstName, borrowerLastName, borrowerEmail, borrowerPhone,
      loanAmount, interestRate, termMonths, ltv, propertyType, propertyAddress,
      propertyCity, propertyState, propertyZip, stage, status, createdAt, updatedAt, isLocalOnly
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      deal.loanNumber, deal.borrowerFirstName, deal.borrowerLastName, deal.borrowerEmail,
      deal.borrowerPhone || null, deal.loanAmount, deal.interestRate || null, deal.termMonths || null,
      deal.ltv || null, deal.propertyType || null, deal.propertyAddress || null,
      deal.propertyCity || null, deal.propertyState || null, deal.propertyZip || null,
      deal.stage, deal.status, deal.createdAt, deal.updatedAt, deal.isLocalOnly ? 1 : 0
    ]
  );
  return result.lastInsertRowId;
}

export async function updateDeal(id: number, updates: Partial<Deal>): Promise<void> {
  const db = await getDatabase();
  const fields: string[] = [];
  const values: any[] = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (key !== 'id') {
      fields.push(`${key} = ?`);
      if (typeof value === 'boolean') {
        values.push(value ? 1 : 0);
      } else {
        values.push(value);
      }
    }
  });

  if (fields.length === 0) return;

  values.push(id);
  await db.runAsync(
    `UPDATE deals SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function getDealById(id: number): Promise<Deal | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<any>(
    'SELECT * FROM deals WHERE id = ?',
    [id]
  );
  return result ? normalizeDeal(result) : null;
}

export async function getDealsByStatus(status: string, limit: number = 50, offset: number = 0): Promise<Deal[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>(
    'SELECT * FROM deals WHERE status = ? ORDER BY updatedAt DESC LIMIT ? OFFSET ?',
    [status, limit, offset]
  );
  return results.map(normalizeDeal);
}

export async function getAllDeals(limit: number = 50, offset: number = 0): Promise<Deal[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>(
    'SELECT * FROM deals ORDER BY updatedAt DESC LIMIT ? OFFSET ?',
    [limit, offset]
  );
  return results.map(normalizeDeal);
}

export async function getLocalOnlyDeals(): Promise<Deal[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>(
    'SELECT * FROM deals WHERE isLocalOnly = 1 ORDER BY createdAt DESC'
  );
  return results.map(normalizeDeal);
}

export async function getUnsyncedDeals(): Promise<Deal[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>(
    'SELECT * FROM deals WHERE syncedAt IS NULL OR isLocalOnly = 1 ORDER BY updatedAt DESC'
  );
  return results.map(normalizeDeal);
}

export async function deleteDeal(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM deals WHERE id = ?', [id]);
}

// ─── CONDITIONS QUERIES ────────────────────────────────────────────────────

export async function insertCondition(condition: Omit<DealCondition, 'id'>): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO deal_conditions (
      dealId, title, description, priority, dueDate, satisfiedAt, createdAt, updatedAt, isLocalOnly
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      condition.dealId, condition.title, condition.description || null, condition.priority,
      condition.dueDate || null, condition.satisfiedAt || null, condition.createdAt,
      condition.updatedAt, condition.isLocalOnly ? 1 : 0
    ]
  );
  return result.lastInsertRowId;
}

export async function getConditionsByDealId(dealId: number): Promise<DealCondition[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>(
    'SELECT * FROM deal_conditions WHERE dealId = ? ORDER BY createdAt DESC',
    [dealId]
  );
  return results.map(normalizeCondition);
}

export async function updateCondition(id: number, updates: Partial<DealCondition>): Promise<void> {
  const db = await getDatabase();
  const fields: string[] = [];
  const values: any[] = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (key !== 'id' && key !== 'dealId') {
      fields.push(`${key} = ?`);
      if (typeof value === 'boolean') {
        values.push(value ? 1 : 0);
      } else {
        values.push(value);
      }
    }
  });

  if (fields.length === 0) return;

  values.push(id);
  await db.runAsync(
    `UPDATE deal_conditions SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteCondition(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM deal_conditions WHERE id = ?', [id]);
}

// ─── NOTES QUERIES ────────────────────────────────────────────────────────

export async function insertNote(note: Omit<DealNote, 'id'>): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO deal_notes (
      dealId, content, photoUrls, createdAt, updatedAt, isLocalOnly
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      note.dealId, note.content, note.photoUrls ? JSON.stringify(note.photoUrls) : null,
      note.createdAt, note.updatedAt, note.isLocalOnly ? 1 : 0
    ]
  );
  return result.lastInsertRowId;
}

export async function getNotesByDealId(dealId: number): Promise<DealNote[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>(
    'SELECT * FROM deal_notes WHERE dealId = ? ORDER BY createdAt DESC',
    [dealId]
  );
  return results.map(normalizeNote);
}

export async function updateNote(id: number, updates: Partial<DealNote>): Promise<void> {
  const db = await getDatabase();
  const fields: string[] = [];
  const values: any[] = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (key !== 'id' && key !== 'dealId') {
      if (key === 'photoUrls') {
        fields.push(`${key} = ?`);
        values.push(value ? JSON.stringify(value) : null);
      } else {
        fields.push(`${key} = ?`);
        if (typeof value === 'boolean') {
          values.push(value ? 1 : 0);
        } else {
          values.push(value);
        }
      }
    }
  });

  if (fields.length === 0) return;

  values.push(id);
  await db.runAsync(
    `UPDATE deal_notes SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deleteNote(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM deal_notes WHERE id = ?', [id]);
}

// ─── SYNC QUEUE QUERIES ────────────────────────────────────────────────────

export async function enqueueSync(item: Omit<SyncQueue, 'id'>): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO sync_queue (
      entityType, entityId, operation, payload, status, retryCount, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.entityType, item.entityId, item.operation, JSON.stringify(item.payload),
      item.status, item.retryCount, item.createdAt, item.updatedAt
    ]
  );
  return result.lastInsertRowId;
}

export async function getPendingSyncItems(limit: number = 50): Promise<SyncQueue[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>(
    `SELECT * FROM sync_queue WHERE status IN ('pending', 'failed')
     ORDER BY status DESC, createdAt ASC LIMIT ?`,
    [limit]
  );
  return results.map(normalizeSyncQueue);
}

export async function updateSyncStatus(id: number, status: string, error?: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE sync_queue SET status = ?, lastError = ?, updatedAt = ? WHERE id = ?',
    [status, error || null, Date.now(), id]
  );
}

export async function incrementSyncRetry(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE sync_queue SET retryCount = retryCount + 1, updatedAt = ? WHERE id = ?',
    [Date.now(), id]
  );
}

export async function deleteSyncItem(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [id]);
}

export async function getPendingSyncCount(): Promise<number> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM sync_queue WHERE status IN ('pending', 'failed')"
  );
  return result?.count || 0;
}

// ─── SYNC STATUS QUERIES ────────────────────────────────────────────────────

export async function getSyncStatus(): Promise<SyncStatus> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<any>(
    'SELECT * FROM sync_status WHERE id = 1'
  );
  return result ? normalizeSyncStatus(result) : {
    id: 1,
    isSyncing: false,
    pendingCount: 0,
    failedCount: 0,
  };
}

export async function updateSyncStatusRecord(updates: Partial<SyncStatus>): Promise<void> {
  const db = await getDatabase();
  const fields: string[] = [];
  const values: any[] = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (key !== 'id') {
      fields.push(`${key} = ?`);
      if (typeof value === 'boolean') {
        values.push(value ? 1 : 0);
      } else {
        values.push(value);
      }
    }
  });

  if (fields.length === 0) return;

  await db.runAsync(
    `UPDATE sync_status SET ${fields.join(', ')} WHERE id = 1`,
    values
  );
}

// ─── NORMALIZATION HELPERS ────────────────────────────────────────────────

function normalizeDeal(row: any): Deal {
  return {
    ...row,
    isLocalOnly: row.isLocalOnly === 1,
  };
}

function normalizeCondition(row: any): DealCondition {
  return {
    ...row,
    isLocalOnly: row.isLocalOnly === 1,
  };
}

function normalizeNote(row: any): DealNote {
  return {
    ...row,
    photoUrls: row.photoUrls ? JSON.parse(row.photoUrls) : undefined,
    isLocalOnly: row.isLocalOnly === 1,
  };
}

function normalizeSyncQueue(row: any): SyncQueue {
  return {
    ...row,
    payload: JSON.parse(row.payload),
  };
}

function normalizeSyncStatus(row: any): SyncStatus {
  return {
    ...row,
    isSyncing: row.isSyncing === 1,
  };
}
