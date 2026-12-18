import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWidgetSyncPayload,
  createWidgetSyncService,
  reconcileWidgetPublishedAyahs,
} from '../src/mobile/services/createWidgetSync.js';

function makeAyah(globalNumber, textLength = 40) {
  const text = 'ق'.repeat(textLength);
  return {
    id: `1:${globalNumber}`,
    globalNumber,
    surah: 'الفاتحة',
    number: '١',
    reference: 'آية ١',
    text,
    tweetText: `يقول النبي ﷺ : «بلغوا عني ولو آية»\n\n﴿ ${text} ۝١﴾\n\n#بلغوا_عنّي_ولو_آية`,
  };
}

test('buildWidgetSyncPayload filters invalid/oversized ayahs and includes light and dark theme palettes', () => {
  const valid = makeAyah(1, 20);
  const tooLong = makeAyah(2, 260);
  const payload = buildWidgetSyncPayload({
    ayahs: [valid, tooLong, { invalid: true }],
    publishedNumbers: new Set([5, 99999, 5]),
    settings: {
      themePreference: 'dark',
      themePreset: 'indigo',
      widgetUpdateHours: 24,
    },
  });

  assert.equal(payload.ayahs.length, 1);
  assert.equal(payload.ayahs[0].globalNumber, 1);
  assert.deepEqual(payload.publishedNumbers, [5]);
  assert.equal(payload.widgetUpdateHours, 24);
  assert.equal(payload.theme.themePreference, 'dark');
  assert.equal(payload.theme.light.accent, '#2B5B84');
  assert.equal(payload.theme.dark.accent, '#7DB4E8');
});

test('reconcileWidgetPublishedAyahs saves pending widget publishes into stores', async () => {
  const added = [];
  const upserted = [];
  const pending = [makeAyah(12, 20), { bad: true }];

  const service = createWidgetSyncService({
    bridge: {
      async syncWidgetState() { return true; },
      async refreshWidgetNow() { return true; },
      async consumePendingPublishedAyahs() { return pending; },
    },
    publishedStore: {
      async add(num) { added.push(num); },
    },
    historyStore: {
      async upsert(item) { upserted.push(item.globalNumber); },
    },
  });

  const synced = await service.consumePendingPublished();
  assert.deepEqual(synced, [12]);
  assert.deepEqual(added, [12]);
  assert.deepEqual(upserted, [12]);

  assert.deepEqual(await reconcileWidgetPublishedAyahs({ pendingAyahs: [] }), []);
});
