const API_BASE_URL = 'https://quranapi.pages.dev/api';

export const TOTAL_AYAHS = 6236;
export const MAX_POST_LENGTH = 280;

const SURAH_AYAH_COUNTS = Object.freeze([
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99,
  128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34,
  30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29,
  18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
  12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19,
  36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
]);

const DEFAULT_BATCH_SIZE = 6;
const DEFAULT_MAX_BATCHES = 4;
const DEFAULT_TIMEOUT_MS = 8000;
const arabicNumbers = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const arabicMarks = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/gu;

export class AyahFetchError extends Error {
  constructor(message = 'تعذر تحميل الآيات') {
    super(message);
    this.name = 'AyahFetchError';
    this.code = 'AYAH_FETCH_FAILED';
  }
}

export class AyahExhaustedError extends Error {
  constructor(message = 'لا توجد آيات جديدة متاحة') {
    super(message);
    this.name = 'AyahExhaustedError';
    this.code = 'AYAH_EXHAUSTED';
  }
}

function toArabicNumber(number) {
  return number.toString().replace(/\d/g, (digit) => arabicNumbers[Number(digit)]);
}

function normalizeSurahName(name) {
  return name
    .replace(arabicMarks, '')
    .replace(/^سورة\s+/u, '')
    .replace(/ٱ/g, 'ا')
    .trim();
}

function isIntegerInRange(value, minimum, maximum) {
  return Number.isInteger(value) && value >= minimum && value <= maximum;
}

export function globalNumberToVerseKey(globalNumber) {
  if (!isIntegerInRange(globalNumber, 1, TOTAL_AYAHS)) {
    throw new TypeError('Invalid global ayah number');
  }

  let ayahNumber = globalNumber;

  for (let index = 0; index < SURAH_AYAH_COUNTS.length; index += 1) {
    const surahAyahCount = SURAH_AYAH_COUNTS[index];
    if (ayahNumber <= surahAyahCount) {
      return { surahNumber: index + 1, ayahNumber };
    }
    ayahNumber -= surahAyahCount;
  }

  throw new TypeError('Invalid global ayah number');
}

export function formatApiAyah(data, globalNumber) {
  const expectedVerse = isIntegerInRange(globalNumber, 1, TOTAL_AYAHS)
    ? globalNumberToVerseKey(globalNumber)
    : null;
  const valid = data
    && expectedVerse
    && data.surahNo === expectedVerse.surahNumber
    && data.ayahNo === expectedVerse.ayahNumber
    && typeof data.arabic1 === 'string'
    && data.arabic1.trim().length > 0
    && typeof data.surahNameArabic === 'string'
    && data.surahNameArabic.trim().length > 0;

  if (!valid) {
    throw new AyahFetchError();
  }

  const number = toArabicNumber(data.ayahNo);
  const surah = normalizeSurahName(data.surahNameArabic);
  const surahHashtag = surah.replace(/\s+/g, '_');
  const tweetText = `يقول النبي ﷺ : «بلغوا عني ولو آية»

﴿ ${data.arabic1} ۝${number}﴾

#بلغوا_عنّي_ولو_آية
#سورة_${surahHashtag}`;

  return {
    id: `${data.surahNo}:${data.ayahNo}`,
    globalNumber,
    surah,
    number,
    reference: `آية ${number}`,
    text: data.arabic1,
    tweetText,
    tweetLength: tweetText.length,
  };
}

function normalizeExcludedNumbers(excludedNumbers) {
  return new Set(
    [...excludedNumbers]
      .map(Number)
      .filter((number) => isIntegerInRange(number, 1, TOTAL_AYAHS))
  );
}

export function pickRandomNumbers({
  count,
  excludedNumbers = [],
  random = Math.random,
}) {
  if (!Number.isInteger(count) || count < 1 || typeof random !== 'function') {
    throw new TypeError('Invalid random ayah selection options');
  }

  const excluded = normalizeExcludedNumbers(excludedNumbers);
  if (TOTAL_AYAHS - excluded.size < count) {
    throw new AyahExhaustedError();
  }

  const selected = [];
  const selectedSet = new Set();

  while (selected.length < count) {
    const randomValue = Math.min(Math.max(Number(random()) || 0, 0), 0.9999999999999999);
    const start = Math.floor(randomValue * TOTAL_AYAHS) + 1;

    for (let offset = 0; offset < TOTAL_AYAHS; offset += 1) {
      const candidate = ((start - 1 + offset) % TOTAL_AYAHS) + 1;
      if (!excluded.has(candidate) && !selectedSet.has(candidate)) {
        selected.push(candidate);
        selectedSet.add(candidate);
        break;
      }
    }
  }

  return selected;
}

async function fetchAyah(globalNumber, {
  fetchImpl,
  requestTimeoutMs,
}) {
  const { surahNumber, ayahNumber } = globalNumberToVerseKey(globalNumber);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetchImpl(
      `${API_BASE_URL}/${surahNumber}/${ayahNumber}.json`,
      { signal: controller.signal }
    );

    if (!response?.ok) {
      throw new AyahFetchError();
    }

    const payload = await response.json();
    return formatApiAyah(payload, globalNumber);
  } catch (error) {
    if (error instanceof AyahFetchError) {
      throw error;
    }
    throw new AyahFetchError();
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchAyahByGlobalNumber(globalNumber, {
  fetchImpl = globalThis.fetch,
  requestTimeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (!isIntegerInRange(globalNumber, 1, TOTAL_AYAHS) || typeof fetchImpl !== 'function') {
    throw new TypeError('Invalid ayah lookup options');
  }
  if (!Number.isFinite(requestTimeoutMs) || requestTimeoutMs <= 0) {
    throw new TypeError('Invalid ayah lookup timeout');
  }

  return fetchAyah(globalNumber, { fetchImpl, requestTimeoutMs });
}

export async function fetchRandomAyahs({
  count = 3,
  excludedNumbers = [],
  fetchImpl = globalThis.fetch,
  random = Math.random,
  requestTimeoutMs = DEFAULT_TIMEOUT_MS,
  batchSize = DEFAULT_BATCH_SIZE,
  maxBatches = DEFAULT_MAX_BATCHES,
} = {}) {
  if (
    !Number.isInteger(count)
    || count < 1
    || !Number.isInteger(batchSize)
    || batchSize < 1
    || !Number.isInteger(maxBatches)
    || maxBatches < 1
    || !Number.isFinite(requestTimeoutMs)
    || requestTimeoutMs <= 0
    || typeof fetchImpl !== 'function'
  ) {
    throw new TypeError('Invalid ayah fetch options');
  }

  const attempted = normalizeExcludedNumbers(excludedNumbers);
  if (TOTAL_AYAHS - attempted.size < count) {
    throw new AyahExhaustedError();
  }

  const selected = [];

  for (let batch = 0; batch < maxBatches && selected.length < count; batch += 1) {
    const available = TOTAL_AYAHS - attempted.size;
    if (available === 0) break;

    const candidates = pickRandomNumbers({
      count: Math.min(batchSize, available),
      excludedNumbers: attempted,
      random,
    });
    candidates.forEach((number) => attempted.add(number));

    const settled = await Promise.allSettled(
      candidates.map((number) => fetchAyah(number, { fetchImpl, requestTimeoutMs }))
    );

    if (settled.every((entry) => entry.status === 'rejected')) {
      throw new AyahFetchError();
    }

    for (const entry of settled) {
      if (entry.status === 'fulfilled' && entry.value.tweetLength <= MAX_POST_LENGTH) {
        selected.push(entry.value);
        if (selected.length === count) break;
      }
    }
  }

  if (selected.length < count) {
    throw new AyahFetchError();
  }

  return selected;
}
