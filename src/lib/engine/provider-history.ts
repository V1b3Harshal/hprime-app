/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Adaptive Provider Selection Engine - Local IndexedDB Provider History & Cooldowns
 */

import { ProviderMetrics } from './qoe-model';

const DB_NAME = 'hprime_engine_db';
const DB_VERSION = 1;
const STORE_METRICS = 'provider_metrics';
const STORE_COOLDOWNS = 'provider_cooldowns';

function openEngineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported'));
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e: any) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_METRICS)) {
        db.createObjectStore(STORE_METRICS, { keyPath: 'providerId' });
      }
      if (!db.objectStoreNames.contains(STORE_COOLDOWNS)) {
        db.createObjectStore(STORE_COOLDOWNS, { keyPath: 'providerId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getStoredProviderMetrics(providerId: string): Promise<ProviderMetrics | null> {
  try {
    const db = await openEngineDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_METRICS, 'readonly');
      const store = tx.objectStore(STORE_METRICS);
      const req = store.get(providerId);
      req.onsuccess = () => resolve(req.result?.metrics || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveStoredProviderMetrics(providerId: string, metrics: ProviderMetrics): Promise<void> {
  try {
    const db = await openEngineDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_METRICS, 'readwrite');
      const store = tx.objectStore(STORE_METRICS);
      store.put({ providerId, metrics, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB write failures gracefully
  }
}

export async function getProviderCooldown(providerId: string): Promise<number | null> {
  try {
    const db = await openEngineDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_COOLDOWNS, 'readonly');
      const store = tx.objectStore(STORE_COOLDOWNS);
      const req = store.get(providerId);
      req.onsuccess = () => {
        const until = req.result?.cooldownUntil || 0;
        resolve(until > Date.now() ? until : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setProviderCooldown(providerId: string, durationMs: number = 60000): Promise<void> {
  try {
    const db = await openEngineDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_COOLDOWNS, 'readwrite');
      const store = tx.objectStore(STORE_COOLDOWNS);
      const cooldownUntil = Date.now() + durationMs;
      store.put({ providerId, cooldownUntil });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}
