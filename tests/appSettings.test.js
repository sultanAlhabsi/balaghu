import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_SETTINGS_KEY,
  createAppSettingsStore,
  createDefaultAppSettings,
} from '../src/mobile/storage/createAppSettingsStore.js';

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

test('loads default app settings when storage is empty', async () => {
  const store = createAppSettingsStore(memoryStorage());
  const loaded = await store.load();

  assert.deepEqual(loaded, createDefaultAppSettings());
});

test('persists valid preferences across restarts and normalizes invalid fields', async () => {
  const storage = memoryStorage();
  const storeA = createAppSettingsStore(storage);

  await storeA.updateSettings({
    themePreference: 'dark',
    themePreset: 'indigo',
    customAccentColor: '#2a5',
    ayahFontSize: 'large',
    homeAyahCount: 5,
    remindersEnabled: false,
    reminderIntervalHours: 2,
    activeHoursEnabled: true,
    activeStartHour: 9,
    activeEndHour: 21,
    widgetUpdateHours: 24,
    unknownExtra: 'ignored',
  });

  const storeB = createAppSettingsStore(storage);
  const reloaded = await storeB.load();
  assert.deepEqual(reloaded, {
    themePreference: 'dark',
    themePreset: 'indigo',
    customAccentColor: '#22AA55',
    ayahFontSize: 'large',
    homeAyahCount: 5,
    remindersEnabled: false,
    reminderIntervalHours: 2,
    activeHoursEnabled: true,
    activeStartHour: 9,
    activeEndHour: 21,
    widgetUpdateHours: 24,
  });

  await storeB.updateSettings({
    themePreference: 'sepia',
    themePreset: 'neon',
    customAccentColor: 'not-a-color',
    homeAyahCount: 99,
    activeStartHour: 40,
    widgetUpdateHours: 12,
  });

  const normalized = await storeB.load();
  assert.equal(normalized.themePreference, 'system');
  assert.equal(normalized.themePreset, 'pine');
  assert.equal(normalized.customAccentColor, '#1F7A5C');
  assert.equal(normalized.homeAyahCount, 3);
  assert.equal(normalized.activeStartHour, 8);
  assert.equal(normalized.widgetUpdateHours, 6);
});

test('serializes concurrent settings writes without dropping updates', async () => {
  const storage = memoryStorage();
  const store = createAppSettingsStore(storage);

  await Promise.all([
    store.updateSettings({ themePreference: 'light' }),
    store.updateSettings({ ayahFontSize: 'small' }),
    store.updateSettings({ homeAyahCount: 5 }),
    store.updateSettings({ reminderIntervalHours: 3 }),
  ]);

  const saved = await store.load();
  assert.equal(saved.themePreference, 'light');
  assert.equal(saved.ayahFontSize, 'small');
  assert.equal(saved.homeAyahCount, 5);
  assert.equal(saved.reminderIntervalHours, 3);
});

test('recovers safely when stored settings JSON is corrupted', async () => {
  const storage = memoryStorage({ [APP_SETTINGS_KEY]: '{invalid-json' });
  const store = createAppSettingsStore(storage);

  await assert.rejects(() => store.load());

  const repaired = await store.updateSettings({ themePreference: 'dark' });
  assert.equal(repaired.themePreference, 'dark');
  assert.equal(repaired.homeAyahCount, 3);
});
