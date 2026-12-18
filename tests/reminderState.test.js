import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REMINDER_STATE_KEY,
  ReminderStateStorageError,
  createDefaultReminderState,
  createReminderStateStore,
} from '../src/mobile/storage/createReminderStateStore.js';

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

function sampleAyah(globalNumber, suffix = '') {
  return {
    id: `1:${globalNumber}`,
    globalNumber,
    surah: 'الفاتحة',
    number: String(globalNumber),
    reference: `آية ${globalNumber}`,
    text: `نص الآية ${globalNumber}${suffix}`,
    tweetText: `تغريدة ${globalNumber}${suffix}`,
    extraIgnoredField: 'should-be-stripped',
  };
}

test('loads default reminder state when storage is empty', async () => {
  const store = createReminderStateStore(memoryStorage());
  assert.deepEqual(await store.load(), createDefaultReminderState());
});

test('normalizes and deduplicates saved available ayahs across store restarts', async () => {
  const storage = memoryStorage();
  const firstStore = createReminderStateStore(storage);

  await firstStore.saveAvailableAyahs([
    sampleAyah(1),
    sampleAyah(1, '-dup'),
    { invalid: true },
    sampleAyah(2),
  ]);
  await firstStore.pauseForDate('2026-12-10', 1796932800000, 2);

  const restartedStore = createReminderStateStore(storage);
  const loaded = await restartedStore.load();

  assert.equal(loaded.pausedDate, '2026-12-10');
  assert.equal(loaded.nextTriggerAt, 1796932800000);
  assert.equal(loaded.activeAyahGlobalNumber, 2);
  assert.deepEqual(loaded.availableAyahs.map((ayah) => ayah.globalNumber), [1, 2]);
  assert.equal('extraIgnoredField' in loaded.availableAyahs[0], false);
});

test('serializes concurrent reminder state writes without losing updates', async () => {
  const storage = memoryStorage();
  const store = createReminderStateStore(storage);

  await Promise.all([
    store.saveAvailableAyahs([sampleAyah(10), sampleAyah(11)]),
    store.setActiveAyah(11),
    store.pauseForDate('2026-12-10', 1796932800000),
  ]);

  const loaded = await store.load();
  assert.deepEqual(loaded.availableAyahs.map((ayah) => ayah.globalNumber), [10, 11]);
  assert.equal(loaded.activeAyahGlobalNumber, 11);
  assert.equal(loaded.pausedDate, '2026-12-10');
  assert.equal(loaded.nextTriggerAt, 1796932800000);
});

test('rejects malformed stored JSON on load and validates pause date format', async () => {
  const store = createReminderStateStore(memoryStorage({
    [REMINDER_STATE_KEY]: '{broken',
  }));

  await assert.rejects(() => store.load(), ReminderStateStorageError);
  await assert.rejects(() => store.pauseForDate('bad-date'), TypeError);
});
