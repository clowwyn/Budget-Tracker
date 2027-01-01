/**
 * Local-first document storage for Bloom Budget.
 *
 * The web app keeps its "NoSQL" data in IndexedDB: a single object store
 * (`documents`) holding four JSON documents — wallets, transactions, reminders
 * and settings. Everything works offline; nothing leaves the device. If
 * IndexedDB is unavailable (some private modes), the same documents fall back
 * to localStorage so no data is lost.
 */

export type DocKey = 'wallets' | 'transactions' | 'reminders' | 'settings';
export const DOC_KEYS: DocKey[] = ['wallets', 'transactions', 'reminders', 'settings'];

const DB_NAME = 'bloom-budget';
const DB_VERSION = 1;
const STORE = 'documents';
const LS_PREFIX = 'bloom-doc:';
const memory = new Map<DocKey, unknown>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function readDoc<T>(key: DocKey, fallback: T): Promise<T> {
  const db = await openDb();
  if (db) {
    try {
      const value = await new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const request = tx.objectStore(STORE).get(key);
        request.onsuccess = () => resolve(request.result as T | undefined);
        request.onerror = () => reject(request.error);
      });
      if (value !== undefined) return value as T;
    } catch {
      // fall through to localStorage
    }
  }
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore malformed fallback entries
  }
  return fallback;
}

export async function writeDoc<T>(key: DocKey, value: T): Promise<void> {
  memory.set(key, value);
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
      return;
    } catch {
      // fall through to localStorage
    }
  }
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // best-effort (storage may be full or disabled)
  }
}

export async function writeDocs(docs: Partial<Record<DocKey, unknown>>): Promise<void> {
  await Promise.all(
    (Object.keys(docs) as DocKey[]).map((key) => writeDoc(key, docs[key])),
  );
}

export async function clearDocs(): Promise<void> {
  memory.clear();
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
  }
  for (const key of DOC_KEYS) {
    try {
      localStorage.removeItem(LS_PREFIX + key);
    } catch {
      // ignore
    }
  }
}

export type StorageBackend = 'IndexedDB' | 'localStorage';

export async function getStorageBackend(): Promise<StorageBackend> {
  const db = await openDb();
  return db ? 'IndexedDB' : 'localStorage';
}

/** Approximate size of stored documents in bytes (for the settings summary). */
export function dataSizeBytes(value: unknown): number {
  try {
    return new Blob([JSON.stringify(value)]).size;
  } catch {
    return 0;
  }
}
