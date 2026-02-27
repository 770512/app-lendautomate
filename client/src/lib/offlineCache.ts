/**
 * offlineCache.ts
 * IndexedDB-backed cache for investor portal data.
 * Stores statement data, positions, and fund subscriptions so investors
 * can review their portfolio even without connectivity.
 *
 * DB name:    investor-portal-cache
 * Version:    1
 * Stores:
 *   - statements   keyed by `${investorId}:${fromDate}:${toDate}`
 *   - portalData   keyed by investorId (overview, subscriptions, distributions)
 */

const DB_NAME = "investor-portal-cache";
const DB_VERSION = 1;
const STORE_STATEMENTS = "statements";
const STORE_PORTAL = "portalData";

// Maximum age of a cached entry before it is considered stale (4 hours)
const MAX_AGE_MS = 4 * 60 * 60 * 1000;

interface CacheEntry<T> {
  key: string;
  data: T;
  cachedAt: number; // Unix ms
}

// ── Open / initialise DB ──────────────────────────────────────────────────────
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_STATEMENTS)) {
        db.createObjectStore(STORE_STATEMENTS, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_PORTAL)) {
        db.createObjectStore(STORE_PORTAL, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ── Generic get / put helpers ─────────────────────────────────────────────────
async function cacheGet<T>(store: string, key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => {
        const entry = req.result as CacheEntry<T> | undefined;
        if (!entry) return resolve(null);
        // Treat as stale if older than MAX_AGE_MS
        if (Date.now() - entry.cachedAt > MAX_AGE_MS) return resolve(null);
        resolve(entry.data);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function cachePut<T>(store: string, key: string, data: T): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const entry: CacheEntry<T> = { key, data, cachedAt: Date.now() };
      const req = tx.objectStore(store).put(entry);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Silently fail — offline cache is best-effort
  }
}

async function cacheGetStale<T>(store: string, key: string): Promise<{ data: T; cachedAt: number } | null> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => {
        const entry = req.result as CacheEntry<T> | undefined;
        if (!entry) return resolve(null);
        resolve({ data: entry.data, cachedAt: entry.cachedAt });
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Cache a statement result for a given investor + date range. */
export async function cacheStatement<T>(
  investorId: number | string,
  fromDate: string,
  toDate: string,
  data: T
): Promise<void> {
  const key = `${investorId}:${fromDate}:${toDate}`;
  await cachePut(STORE_STATEMENTS, key, data);
}

/** Retrieve a cached statement (returns null if missing or stale). */
export async function getCachedStatement<T>(
  investorId: number | string,
  fromDate: string,
  toDate: string
): Promise<T | null> {
  const key = `${investorId}:${fromDate}:${toDate}`;
  return cacheGet<T>(STORE_STATEMENTS, key);
}

/**
 * Retrieve a cached statement even if stale, along with its cache timestamp.
 * Used for offline fallback — shows data with a "last updated" notice.
 */
export async function getCachedStatementStale<T>(
  investorId: number | string,
  fromDate: string,
  toDate: string
): Promise<{ data: T; cachedAt: number } | null> {
  const key = `${investorId}:${fromDate}:${toDate}`;
  return cacheGetStale<T>(STORE_STATEMENTS, key);
}

/** Cache the full portal overview data (positions, subscriptions, distributions). */
export async function cachePortalData<T>(investorId: number | string, data: T): Promise<void> {
  await cachePut(STORE_PORTAL, String(investorId), data);
}

/** Retrieve cached portal data (returns null if missing or stale). */
export async function getCachedPortalData<T>(investorId: number | string): Promise<T | null> {
  return cacheGet<T>(STORE_PORTAL, String(investorId));
}

/**
 * Retrieve cached portal data even if stale.
 * Used for offline fallback.
 */
export async function getCachedPortalDataStale<T>(
  investorId: number | string
): Promise<{ data: T; cachedAt: number } | null> {
  return cacheGetStale<T>(STORE_PORTAL, String(investorId));
}

/** Returns true if the browser supports IndexedDB. */
export function isOfflineCacheSupported(): boolean {
  return typeof indexedDB !== "undefined";
}

/** Format a cachedAt timestamp as a human-readable "last updated" string. */
export function formatCacheAge(cachedAt: number): string {
  const diffMs = Date.now() - cachedAt;
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins} min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(cachedAt).toLocaleDateString();
}
