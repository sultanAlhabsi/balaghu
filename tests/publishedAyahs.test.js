import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PUBLISHED_AYAHS_KEY,
  PublishedAyahsStorageError,
  createPublishedAyahsStore,
} from '../src/mobile/storage/createPublishedAyahsStore.js';

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));

  return {
    async getItem(key) {
      return values.get(key) ?? null;
    },
    async setItem(key, value) {
      values.set(key, value);
    },
    value(key) {
      return values.get(key) ?? null;
    },
  };
}

test('loads unique valid global ayah numbers only', async () => {
  const storage = memoryStorage({
    [PUBLISHED_AYAHS_KEY]: JSON.stringify([262, 262, 0, 6237, '5', 5]),
  });
  const store = createPublishedAyahsStore(storage);

  assert.deepEqual(await store.load(), [262, 5]);
});

test('reports malformed stored JSON instead of forgetting published ayahs', async () => {
  const storage = memoryStorage({ [PUBLISHED_AYAHS_KEY]: '{bad json' });
  const store = createPublishedAyahsStore(storage);

  await assert.rejects(() => store.load(), PublishedAyahsStorageError);
});

test('reports a non-array stored value as invalid', async () => {
  const storage = memoryStorage({
    [PUBLISHED_AYAHS_KEY]: JSON.stringify({ published: [262] }),
  });
  const store = createPublishedAyahsStore(storage);

  await assert.rejects(() => store.load(), PublishedAyahsStorageError);
});

test('adds a published ayah only once', async () => {
  const storage = memoryStorage();
  const store = createPublishedAyahsStore(storage);

  await store.add(262);
  await store.add(262);

  assert.deepEqual(JSON.parse(storage.value(PUBLISHED_AYAHS_KEY)), [262]);
});

test('serializes concurrent writes so published ayahs are not lost', async () => {
  const storage = memoryStorage();
  const store = createPublishedAyahsStore(storage);

  await Promise.all([store.add(262), store.add(263)]);

  assert.deepEqual(JSON.parse(storage.value(PUBLISHED_AYAHS_KEY)), [262, 263]);
});

test('removes only the requested ayah during rollback', async () => {
  const storage = memoryStorage({
    [PUBLISHED_AYAHS_KEY]: JSON.stringify([262, 263]),
  });
  const store = createPublishedAyahsStore(storage);

  await store.remove(262);

  assert.deepEqual(JSON.parse(storage.value(PUBLISHED_AYAHS_KEY)), [263]);
});

test('rejects invalid global ayah numbers before writing', async () => {
  const storage = memoryStorage();
  const store = createPublishedAyahsStore(storage);

  await assert.rejects(() => store.add(0), TypeError);
  assert.equal(storage.value(PUBLISHED_AYAHS_KEY), null);
});
