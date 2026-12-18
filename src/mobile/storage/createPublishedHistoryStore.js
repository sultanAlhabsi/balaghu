import { normalizeAyahSnapshot } from './createReminderStateStore.js';

export const PUBLISHED_HISTORY_KEY = '@balaghu/published-ayah-history-v1';

export class PublishedHistoryStorageError extends Error {
  constructor(message = 'تعذر قراءة أو حفظ سجل المنشورات', options) {
    super(message, options);
    this.name = 'PublishedHistoryStorageError';
    this.code = 'PUBLISHED_HISTORY_STORAGE_FAILED';
  }
}

function normalizePublishedAt(value) {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return new Date(value).toISOString();
  }
  return null;
}

export function normalizeHistoryEntry(entry) {
  const snapshot = normalizeAyahSnapshot(entry);
  if (!snapshot) return null;

  return {
    ...snapshot,
    publishedAt: normalizePublishedAt(entry?.publishedAt),
  };
}

function normalizeHistoryList(raw) {
  if (!Array.isArray(raw)) {
    throw new PublishedHistoryStorageError();
  }

  const seen = new Set();
  const entries = [];

  for (const item of raw) {
    const clean = normalizeHistoryEntry(item);
    if (clean && !seen.has(clean.globalNumber)) {
      seen.add(clean.globalNumber);
      entries.push(clean);
    }
  }

  return entries;
}

/**
 * Stores rich ayah snapshots and timestamps for previously published ayahs.
 */
export function createPublishedHistoryStore(storage) {
  if (
    !storage
    || typeof storage.getItem !== 'function'
    || typeof storage.setItem !== 'function'
  ) {
    throw new TypeError('A compatible storage adapter is required');
  }

  let writeQueue = Promise.resolve();

  const load = async () => {
    try {
      const raw = await storage.getItem(PUBLISHED_HISTORY_KEY);
      if (raw === null) return [];
      return normalizeHistoryList(JSON.parse(raw));
    } catch (error) {
      if (error instanceof PublishedHistoryStorageError) {
        throw error;
      }
      throw new PublishedHistoryStorageError(undefined, { cause: error });
    }
  };

  const update = (updater) => {
    const operation = writeQueue.then(async () => {
      let current;
      try {
        current = await load();
      } catch (error) {
        if (error instanceof PublishedHistoryStorageError) {
          current = [];
        } else {
          throw error;
        }
      }

      const next = normalizeHistoryList(updater(current));

      try {
        await storage.setItem(PUBLISHED_HISTORY_KEY, JSON.stringify(next));
      } catch (error) {
        throw new PublishedHistoryStorageError('تعذر حفظ سجل المنشورات', { cause: error });
      }

      return next;
    });

    writeQueue = operation.catch(() => undefined);
    return operation;
  };

  return {
    load,
    upsert(ayah, publishedAt = new Date().toISOString()) {
      const clean = normalizeHistoryEntry({
        ...ayah,
        publishedAt: normalizePublishedAt(publishedAt) ?? new Date().toISOString(),
      });
      if (!clean) {
        return Promise.resolve([]);
      }

      return update((current) => [
        clean,
        ...current.filter((item) => item.globalNumber !== clean.globalNumber),
      ]);
    },
    mergeMissing(ayahs) {
      if (!Array.isArray(ayahs) || ayahs.length === 0) {
        return load();
      }

      return update((current) => {
        const existingNumbers = new Set(current.map((item) => item.globalNumber));
        const additions = ayahs
          .map((item) => normalizeHistoryEntry(item))
          .filter((item) => item && !existingNumbers.has(item.globalNumber));
        return [...current, ...additions];
      });
    },
    remove(globalNumber) {
      if (!Number.isInteger(globalNumber) || globalNumber < 1) {
        return Promise.reject(new TypeError('Invalid global ayah number'));
      }
      return update((current) => current.filter((item) => item.globalNumber !== globalNumber));
    },
  };
}
