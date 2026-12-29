import { isValidDateStr } from './dates';
import { isSafeDataImage } from './types';

const DB_NAME = 'daymark_photos_db';
const STORE_NAME = 'galleries';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function sanitizeMap(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidDateStr(k) && Array.isArray(v)) {
      const clean = v.filter(isSafeDataImage).slice(0, 12);
      if (clean.length) out[k] = clean;
    }
  }
  return out;
}

export async function loadPhotoVault(uid: string): Promise<Record<string, string[]>> {
  try {
    const db = await openDb();
    const result = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(uid);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result) return sanitizeMap(result);
  } catch {
    // Fallback to localStorage below
  }
  try {
    const legacy = localStorage.getItem(`vickydaymark_photos_${uid}`);
    if (legacy) {
      const parsed = sanitizeMap(JSON.parse(legacy));
      void savePhotoVault(uid, parsed);
      return parsed;
    }
  } catch {
    // Ignore parse errors
  }
  return {};
}

export async function savePhotoVault(uid: string, map: Record<string, string[]>): Promise<boolean> {
  const clean = sanitizeMap(map);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(clean, uid);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    try {
      localStorage.setItem(`vickydaymark_photos_${uid}`, JSON.stringify(clean));
      return true;
    } catch {
      return false;
    }
  }
}

export async function deletePhotoVault(uid: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(uid);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(`vickydaymark_photos_${uid}`);
  } catch {
    // Ignore
  }
}
