import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AyahExhaustedError,
  AyahFetchError,
  fetchAyahByGlobalNumber,
  fetchRandomAyahs,
  formatApiAyah,
  globalNumberToVerseKey,
  pickRandomNumbers,
} from '../src/mobile/services/quranApi.js';

function apiData(surahNo, ayahNo, text = 'نَصٌّ قَصِيرٌ') {
  return {
    surahNo,
    ayahNo,
    surahNameArabic: surahNo === 2 ? 'البقرة' : 'الفاتحة',
    arabic1: text,
  };
}

function successfulResponse(data) {
  return {
    ok: true,
    json: async () => data,
  };
}

test('formats an API ayah for the existing card and X post', () => {
  const ayah = formatApiAyah(apiData(2, 255), 262);

  assert.equal(ayah.id, '2:255');
  assert.equal(ayah.globalNumber, 262);
  assert.equal(ayah.surah, 'البقرة');
  assert.equal(ayah.number, '٢٥٥');
  assert.equal(ayah.reference, 'آية ٢٥٥');
  assert.match(ayah.tweetText, /﴿ نَصٌّ قَصِيرٌ ۝٢٥٥﴾/);
  assert.match(ayah.tweetText, /#سورة_البقرة/);
  assert.equal(ayah.tweetLength, ayah.tweetText.length);
});

test('rejects malformed API ayah data', () => {
  assert.throws(
    () => formatApiAyah({ surahNo: 1, arabic1: 'نص' }, 1),
    AyahFetchError
  );
});

test('maps global ayah numbers to the Quran API verse key', () => {
  assert.deepEqual(globalNumberToVerseKey(1), { surahNumber: 1, ayahNumber: 1 });
  assert.deepEqual(globalNumberToVerseKey(7), { surahNumber: 1, ayahNumber: 7 });
  assert.deepEqual(globalNumberToVerseKey(8), { surahNumber: 2, ayahNumber: 1 });
  assert.deepEqual(globalNumberToVerseKey(262), { surahNumber: 2, ayahNumber: 255 });
  assert.deepEqual(globalNumberToVerseKey(6236), { surahNumber: 114, ayahNumber: 6 });
});

test('requests the network-compatible Quran API URL', async () => {
  const requested = [];
  const fetchImpl = async (url) => {
    requested.push(url);
    return successfulResponse(apiData(2, 255));
  };

  const result = await fetchRandomAyahs({
    count: 1,
    excludedNumbers: Array.from({ length: 261 }, (_, index) => index + 1),
    fetchImpl,
    random: () => 0,
    batchSize: 1,
    maxBatches: 1,
  });

  assert.deepEqual(requested, ['https://quranapi.pages.dev/api/2/255.json']);
  assert.equal(result[0].globalNumber, 262);
});

test('selects unique global numbers without excluded values', () => {
  const numbers = pickRandomNumbers({
    count: 3,
    excludedNumbers: [1, 2],
    random: () => 0,
  });

  assert.deepEqual(numbers, [3, 4, 5]);
});

test('reports exhaustion when fewer candidates remain than requested', () => {
  const excludedNumbers = Array.from({ length: 6234 }, (_, index) => index + 1);

  assert.throws(
    () => pickRandomNumbers({ count: 3, excludedNumbers, random: () => 0 }),
    AyahExhaustedError
  );
});

test('replaces posts longer than 280 characters', async () => {
  const texts = new Map([
    [1, 'ط'.repeat(400)],
    [2, 'قصير'],
    [3, 'قصير'],
    [4, 'قصير'],
  ]);
  const fetchImpl = async (url) => {
    const ayahNumber = Number(url.match(/api\/1\/(\d+)\.json/)[1]);
    return successfulResponse(apiData(1, ayahNumber, texts.get(ayahNumber)));
  };

  const result = await fetchRandomAyahs({
    count: 3,
    fetchImpl,
    random: () => 0,
    batchSize: 4,
    maxBatches: 1,
  });

  assert.deepEqual(result.map((ayah) => ayah.globalNumber), [2, 3, 4]);
});

test('does not request excluded global numbers', async () => {
  const requested = [];
  const fetchImpl = async (url) => {
    const ayahNumber = Number(url.match(/api\/1\/(\d+)\.json/)[1]);
    requested.push(ayahNumber);
    return successfulResponse(apiData(1, ayahNumber));
  };

  await fetchRandomAyahs({
    count: 3,
    excludedNumbers: [1, 2, 3],
    fetchImpl,
    random: () => 0,
    batchSize: 3,
    maxBatches: 1,
  });

  assert.deepEqual(requested, [4, 5, 6]);
});

test('fails immediately when every request in a batch fails', async () => {
  let requestCount = 0;
  const fetchImpl = async () => {
    requestCount += 1;
    throw new TypeError('Network request failed');
  };

  await assert.rejects(
    () => fetchRandomAyahs({
      count: 3,
      fetchImpl,
      random: () => 0,
      batchSize: 6,
      maxBatches: 4,
    }),
    AyahFetchError
  );
  assert.equal(requestCount, 6);
});

test('rejects unsuccessful HTTP responses', async () => {
  const fetchImpl = async () => ({ ok: false, status: 503 });

  await assert.rejects(
    () => fetchRandomAyahs({
      count: 1,
      fetchImpl,
      random: () => 0,
      batchSize: 1,
      maxBatches: 1,
    }),
    AyahFetchError
  );
});

test('rejects malformed JSON response data', async () => {
  const fetchImpl = async () => successfulResponse({ surahNo: 1, arabic1: 'نص' });

  await assert.rejects(
    () => fetchRandomAyahs({
      count: 1,
      fetchImpl,
      random: () => 0,
      batchSize: 1,
      maxBatches: 1,
    }),
    AyahFetchError
  );
});

test('rejects an API response for a different verse', async () => {
  const fetchImpl = async () => successfulResponse(apiData(2, 1));

  await assert.rejects(
    () => fetchRandomAyahs({
      count: 1,
      fetchImpl,
      random: () => 0,
      batchSize: 1,
      maxBatches: 1,
    }),
    AyahFetchError
  );
});

test('stops after the configured batches when no post fits', async () => {
  let requestCount = 0;
  const fetchImpl = async (url) => {
    requestCount += 1;
    const ayahNumber = Number(url.match(/api\/1\/(\d+)\.json/)[1]);
    return successfulResponse(apiData(1, ayahNumber, 'ط'.repeat(400)));
  };

  await assert.rejects(
    () => fetchRandomAyahs({
      count: 1,
      fetchImpl,
      random: () => 0,
      batchSize: 2,
      maxBatches: 2,
    }),
    AyahFetchError
  );
  assert.equal(requestCount, 4);
});

test('fetchAyahByGlobalNumber looks up a single formatted verse by global index', async () => {
  const fetchImpl = async (url) => {
    assert.equal(url, 'https://quranapi.pages.dev/api/2/255.json');
    return successfulResponse(apiData(2, 255, 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ', 'سُورَةُ البَقَرَةِ'));
  };

  const result = await fetchAyahByGlobalNumber(262, { fetchImpl });
  assert.equal(result.globalNumber, 262);
  assert.equal(result.id, '2:255');
  assert.equal(result.surah, 'البقرة');
});
