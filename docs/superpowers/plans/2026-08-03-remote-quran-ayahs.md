# Remote Quran Ayahs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the local ayah pool with network-only Al Quran Cloud data and permanently exclude ayahs whose X publish button was used.

**Architecture:** A pure API service selects and formats remote ayahs, a small AsyncStorage adapter persists only published global ayah numbers, and a transaction service coordinates persistence with opening X. `HomeScreen` owns loading/error/session-history state while reusable buttons and cards expose disabled/published states.

**Tech Stack:** Expo SDK 54, React Native 0.81, JavaScript ES modules, Al Quran Cloud REST API, AsyncStorage, Node.js `node:test`.

## Global Constraints

- Al Quran Cloud `quran-uthmani` is the only source of Quran text.
- Never persist Quran text or provide local/offline ayah fallback content.
- Fetch six candidates per batch, at most four batches, with an eight-second request timeout.
- Display exactly three unique ayahs whose formatted X post is at most 280 JavaScript characters.
- Persist only global ayah numbers under `@balaghu/published-ayah-numbers-v1`.
- Clear displayed ayahs and show retry UI after network failure, including refresh failure.
- Preserve all existing uncommitted user changes, especially images, `android/`, `package.json`, `package-lock.json`, and `src/mobile/utils/openXCompose.js`.

---

### Task 1: Remote ayah selection and formatting

**Files:**
- Create: `src/mobile/services/quranApi.js`
- Create: `tests/quranApi.test.js`
- Delete: `src/mobile/data/ayahs.js` only after `HomeScreen` no longer imports it in Task 3

**Interfaces:**
- Produces: `fetchRandomAyahs({ count, excludedNumbers, fetchImpl, random, requestTimeoutMs, batchSize, maxBatches }) -> Promise<Ayah[]>`
- Produces: `formatApiAyah(data) -> Ayah`
- Produces: `pickRandomNumbers({ count, excludedNumbers, random }) -> number[]`
- Produces: `AyahFetchError` and `AyahExhaustedError`

- [ ] **Step 1: Write failing service tests**

Create `tests/quranApi.test.js` with deterministic tests covering Arabic number conversion through `formatApiAyah`, stripping the API's leading `سُورَةُ`, post formatting, unique range-bounded candidates, excluded numbers, malformed responses, HTTP errors, over-280 replacement, and four-batch exhaustion. Use an injected `random` sequence and injected `fetchImpl`; do not call the live API from unit tests.

Core test shape:

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AyahFetchError,
  formatApiAyah,
  fetchRandomAyahs,
  pickRandomNumbers,
} from '../src/mobile/services/quranApi.js';

const apiData = (number, numberInSurah, text = 'نَصٌّ قَصِيرٌ') => ({
  number,
  numberInSurah,
  text,
  surah: { number: 2, name: 'سُورَةُ البَقَرَةِ' },
});

test('formats an API ayah for the existing card and X post', () => {
  const ayah = formatApiAyah(apiData(262, 255));
  assert.equal(ayah.id, '2:255');
  assert.equal(ayah.globalNumber, 262);
  assert.equal(ayah.surah, 'البقرة');
  assert.equal(ayah.number, '٢٥٥');
  assert.match(ayah.tweetText, /#سورة_البقرة/);
});

test('never selects excluded or duplicate global numbers', () => {
  const numbers = pickRandomNumbers({
    count: 3,
    excludedNumbers: [1, 2],
    random: () => 0,
  });
  assert.deepEqual(numbers, [3, 4, 5]);
});

test('replaces posts longer than 280 characters', async () => {
  const texts = new Map([
    [1, 'ط'.repeat(400)],
    [2, 'قصير'],
    [3, 'قصير'],
    [4, 'قصير'],
  ]);
  const fetchImpl = async (url) => {
    const number = Number(url.match(/ayah\/(\d+)\//)[1]);
    return { ok: true, json: async () => ({ data: apiData(number, number, texts.get(number)) }) };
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
```

- [ ] **Step 2: Run tests and verify RED**

Run:

```bash
node --test tests/quranApi.test.js
```

Expected: failure with `ERR_MODULE_NOT_FOUND` for `src/mobile/services/quranApi.js`.

- [ ] **Step 3: Implement the minimal API service**

Implement constants `API_BASE_URL`, `TOTAL_AYAHS = 6236`, `MAX_POST_LENGTH = 280`, `DEFAULT_BATCH_SIZE = 6`, `DEFAULT_MAX_BATCHES = 4`, and `DEFAULT_TIMEOUT_MS = 8000`. Validate integer ranges, normalize the Arabic surah name by removing Quranic marks and the leading `سورة`, build the existing Arabic post text, and use `Promise.allSettled` for each batch.

The selection loop must:

```js
for (let batch = 0; batch < maxBatches && selected.length < count; batch += 1) {
  const candidates = pickRandomNumbers({ count: batchSize, excludedNumbers: attempted, random });
  candidates.forEach((number) => attempted.add(number));
  const settled = await Promise.allSettled(
    candidates.map((number) => fetchAyah(number, { fetchImpl, requestTimeoutMs }))
  );
  if (settled.every((entry) => entry.status === 'rejected')) {
    throw new AyahFetchError('تعذر تحميل الآيات');
  }
  for (const entry of settled) {
    if (entry.status === 'fulfilled' && entry.value.tweetLength <= MAX_POST_LENGTH) {
      selected.push(entry.value);
      if (selected.length === count) break;
    }
  }
}
```

Use `AbortController` and `clearTimeout` in `fetchAyah`, require `{ data }` from the JSON response, and throw `AyahFetchError` if the final count is insufficient.

- [ ] **Step 4: Run service tests and verify GREEN**

Run:

```bash
node --test tests/quranApi.test.js
```

Expected: all remote API service tests pass with no live network access.

---

### Task 2: Published-ayah persistence and publish transaction

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `src/mobile/storage/publishedAyahs.js`
- Create: `src/mobile/services/publishAyah.js`
- Create: `tests/publishedAyahs.test.js`
- Create: `tests/publishAyah.test.js`

**Interfaces:**
- Produces: `createPublishedAyahsStore(storage)` with `load()`, `add(globalNumber)`, and `remove(globalNumber)`
- Produces: singleton `publishedAyahs`
- Produces: `publishAyah({ ayah, store, openCompose }) -> Promise<void>`
- Consumes: existing `openXCompose(text)` without modifying its user-owned implementation

- [ ] **Step 1: Write failing persistence tests**

Use an in-memory storage double:

```js
function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    async getItem(key) { return values.get(key) ?? null; },
    async setItem(key, value) { values.set(key, value); },
  };
}
```

Test that `load()` returns unique valid integers in `1..6236`, malformed stored JSON throws a storage error, `add(262)` persists only once, and `remove(262)` removes only that number.

- [ ] **Step 2: Write failing publish transaction tests**

Test this ordering and rollback behavior:

```js
test('persists before opening X', async () => {
  const events = [];
  await publishAyah({
    ayah: { globalNumber: 262, tweetText: 'text' },
    store: { add: async () => events.push('add'), remove: async () => events.push('remove') },
    openCompose: async () => events.push('open'),
  });
  assert.deepEqual(events, ['add', 'open']);
});

test('rolls back when X cannot open', async () => {
  const events = [];
  await assert.rejects(() => publishAyah({
    ayah: { globalNumber: 262, tweetText: 'text' },
    store: { add: async () => events.push('add'), remove: async () => events.push('remove') },
    openCompose: async () => { events.push('open'); throw new Error('cannot open'); },
  }));
  assert.deepEqual(events, ['add', 'open', 'remove']);
});
```

- [ ] **Step 3: Run persistence and transaction tests and verify RED**

Run:

```bash
node --test tests/publishedAyahs.test.js tests/publishAyah.test.js
```

Expected: module-not-found failures for the two new production modules.

- [ ] **Step 4: Install the Expo-compatible AsyncStorage package**

Run:

```bash
npx expo install @react-native-async-storage/async-storage
```

Expected: Expo chooses the SDK 54-compatible version. Preserve the user's existing `package.json` and lockfile changes; do not reset or replace either file.

- [ ] **Step 5: Implement storage and transaction modules**

`publishedAyahs.js` must define:

```js
export const PUBLISHED_AYAHS_KEY = '@balaghu/published-ayah-numbers-v1';

export function createPublishedAyahsStore(storage) {
  const load = async () => {
    const raw = await storage.getItem(PUBLISHED_AYAHS_KEY);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Invalid published ayah storage');
    return [...new Set(parsed.filter(
      (number) => Number.isInteger(number) && number >= 1 && number <= 6236
    ))];
  };

  const save = (numbers) => storage.setItem(PUBLISHED_AYAHS_KEY, JSON.stringify(numbers));

  return {
    load,
    async add(globalNumber) {
      const numbers = await load();
      if (!numbers.includes(globalNumber)) await save([...numbers, globalNumber]);
    },
    async remove(globalNumber) {
      const numbers = await load();
      await save(numbers.filter((number) => number !== globalNumber));
    },
  };
}

export const publishedAyahs = createPublishedAyahsStore(AsyncStorage);
```

Each write performs read-modify-write with deduplication. `publishAyah.js` saves first, opens X second, and calls `remove` before rethrowing if opening fails. If `add` fails, it never invokes `openCompose`.

- [ ] **Step 6: Run persistence and transaction tests and verify GREEN**

Run:

```bash
node --test tests/publishedAyahs.test.js tests/publishAyah.test.js
```

Expected: all tests pass.

---

### Task 3: Connect network and publishing state to the UI

**Files:**
- Modify: `src/mobile/screens/HomeScreen.js`
- Modify: `src/mobile/components/AyahCard.js`
- Modify: `src/mobile/components/ActionButton.js`
- Delete: `src/mobile/data/ayahs.js`

**Interfaces:**
- Consumes: `fetchRandomAyahs`, `publishedAyahs`, `publishAyah`, and existing `openXCompose`
- Produces: loading, ready, refreshing, error, retry, and published-button UI states

- [ ] **Step 1: Add disabled semantics to `ActionButton`**

Add a `disabled = false` prop. Pass it to `Pressable`, skip scale animations while disabled, expose `accessibilityState={{ disabled }}`, and use opacity `0.5` when disabled or `0.74` only while actively pressed.

- [ ] **Step 2: Move X publish orchestration into `AyahCard` through an injected callback**

Replace the direct `openXCompose` import with a required `onPost(ayah)` prop. Track `posting` and `published` booleans. On success set `published` and show no error; on failure call `onError('تعذر فتح منصة X')`. Render the primary button as:

```jsx
<ActionButton
  icon={published ? 'check' : 'x'}
  label={published ? 'تم' : posting ? 'جاري...' : 'نشر'}
  onPress={postToX}
  theme={theme}
  variant="primary"
  disabled={posting || published}
  accessibilityLabel={`نشر ${ayah.reference} على منصة X`}
/>
```

- [ ] **Step 3: Replace synchronous local initialization in `HomeScreen`**

Initialize `displayedAyahs` as `[]`. Add `initialLoading`, `refreshing`, `loadError`, a `publishedNumbersRef`, a `seenNumbersRef`, and a monotonically increasing request ID ref. On first mount:

1. Load `publishedAyahs.load()`.
2. Save the returned numbers in `publishedNumbersRef`.
3. Call `fetchRandomAyahs` excluding published and seen numbers.
4. Ignore stale/unmounted request results.
5. Add returned global numbers to `seenNumbersRef` and display them.

On refresh, clear cards and error immediately, call the same loader, and leave cards empty if it fails. Replace the artificial 650ms timer with the actual request lifecycle.

- [ ] **Step 4: Add loading and error content**

Inside the existing content container, render the cards only in ready state. During initial load render `ActivityIndicator` and `جاري تحميل الآيات`. On error render `تعذّر تحميل الآيات` (or `لا توجد آيات جديدة متاحة` for exhaustion) and a `Pressable` labeled `إعادة المحاولة`. Keep the existing theme and typography.

- [ ] **Step 5: Connect the publish transaction**

Create a stable callback in `HomeScreen`:

```js
const postAyah = useCallback(async (ayah) => {
  await publishAyah({ ayah, store: publishedAyahs, openCompose: openXCompose });
  publishedNumbersRef.current.add(ayah.globalNumber);
  showSnackbar('تم حفظ الآية ضمن المنشورات');
}, [showSnackbar]);
```

Pass it as `onPost={postAyah}`. This intentionally marks only the X button; copy and generic share remain unchanged.

- [ ] **Step 6: Remove the local ayah pool**

Delete `src/mobile/data/ayahs.js` after confirming no import remains:

```bash
rg -n "data/ayahs|selectRandomAyahs|ayahPool" App.js src tests
```

Expected: no production references to the local data module.

- [ ] **Step 7: Run all unit tests**

Run:

```bash
node --test
```

Expected: API, persistence, publish transaction, and existing X intent tests all pass.

---

### Task 4: Project verification and Android handoff

**Files:**
- Modify: `package.json` to include `"test": "node --test"` while preserving the user's `android` and `ios` scripts
- Generated verification output only: temporary Expo export directory outside tracked source

**Interfaces:**
- Consumes: all completed feature modules
- Produces: reproducible test and Android build evidence

- [ ] **Step 1: Add the test script without overwriting user script changes**

Ensure the scripts object contains:

```json
{
  "start": "expo start",
  "android": "expo run:android",
  "ios": "expo run:ios",
  "web": "expo start --web",
  "test": "node --test"
}
```

- [ ] **Step 2: Run the complete test suite**

Run:

```bash
npm test
```

Expected: all tests pass without warnings or live network calls.

- [ ] **Step 3: Validate Expo dependency compatibility**

Run:

```bash
npx expo-doctor
```

Expected: no dependency version mismatch involving AsyncStorage or Expo SDK 54.

- [ ] **Step 4: Verify the Android JavaScript bundle**

Run:

```bash
verification_dir=$(mktemp -d)
npx expo export --platform android --output-dir "$verification_dir"
```

Expected: Android export completes successfully. Keep the generated directory outside the repository and report its path; no cleanup is required for project correctness.

- [ ] **Step 5: Inspect the final diff and local-data removal**

Run:

```bash
git diff --check
rg -n "ayahPool|selectRandomAyahs|data/ayahs" App.js src tests || true
git status --short
```

Expected: no whitespace errors, no local ayah pool references, and all pre-existing user changes remain present.

- [ ] **Step 6: Provide device installation command**

The user performs the native rebuild and install:

```bash
npx expo run:android --device --no-build-cache
```

Expected: AsyncStorage is autolinked, current source is bundled for development, and the updated app installs on the selected Android device.
