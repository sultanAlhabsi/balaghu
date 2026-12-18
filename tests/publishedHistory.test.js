import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PUBLISHED_HISTORY_KEY,
  createPublishedHistoryStore,
} from '../src/mobile/storage/createPublishedHistoryStore.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    async getItem(key) {
      return map.get(key) ?? null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
  };
}

function makeAyah(globalNumber) {
  return {
    id: `2:${globalNumber}`,
    globalNumber,
    surah: 'البقرة',
    number: String(globalNumber),
    reference: `آية ${globalNumber}`,
    text: `نص ${globalNumber}`,
    tweetText: `تغريدة ${globalNumber}`,
  };
}

test('upserts entries most-recent-first without duplicates and removes cleanly on rollback', async () => {
  const storage = memoryStorage();
  const store = createPublishedHistoryStore(storage);

  await store.upsert(makeAyah(10), '2026-12-10T10:00:00.000Z');
  await store.upsert(makeAyah(20), '2026-12-10T11:00:00.000Z');
  await store.upsert(makeAyah(10), '2026-12-10T12:00:00.000Z');

  let loaded = await store.load();
  assert.deepEqual(loaded.map((item) => item.globalNumber), [10, 20]);
  assert.equal(loaded[0].publishedAt, '2026-12-10T12:00:00.000Z');

  await store.remove(10);
  loaded = await store.load();
  assert.deepEqual(loaded.map((item) => item.globalNumber), [20]);
});

test('mergeMissing hydrates legacy entries while keeping existing recent entries first', async () => {
  const storage = memoryStorage();
  const store = createPublishedHistoryStore(storage);

  await store.upsert(makeAyah(50), '2026-12-10T15:00:00.000Z');
  await store.mergeMissing([
    { ...makeAyah(50), publishedAt: null },
    { ...makeAyah(12), publishedAt: null },
  ]);

  const loaded = await store.load();
  assert.deepEqual(loaded.map((item) => item.globalNumber), [50, 12]);
  assert.equal(loaded[0].publishedAt, '2026-12-10T15:00:00.000Z');
  assert.equal(loaded[1].publishedAt, null);
});

test('reports malformed JSON instead of silently dropping history', async () => {
  const storage = memoryStorage({ [PUBLISHED_HISTORY_KEY]: 'bad' });
  const store = createPublishedHistoryStore(storage);

  await assert.rejects(() => store.load());
});
