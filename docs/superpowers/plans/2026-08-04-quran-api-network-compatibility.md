# Quran API Network Compatibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the unreachable Al Quran Cloud hostname with a network-compatible remote Quran endpoint while preserving network-only text and global-number exclusions.

**Architecture:** `quranApi.js` keeps selecting global ayah numbers, maps each number to a chapter and verse using numeric chapter sizes, and adapts the Quran API response to the existing card model. No UI, storage, or publishing interface changes are required.

**Tech Stack:** Expo SDK 54, React Native 0.81, JavaScript ES modules, Quran API (`quranapi.pages.dev`), Node.js `node:test`, Android Gradle.

## Global Constraints

- Quran text must come from the external API only.
- Local data may contain chapter verse counts, but no Quran text.
- Preserve global ayah numbers `1..6236` as session and persistent exclusion identifiers.
- Preserve the existing six-candidate, four-batch, eight-second timeout behavior.
- Preserve the 280-character post limit and all current UI/storage/X behavior.
- Build and install only the `arm64-v8a` Release APK on the authorized `SM_X510` device.

---

### Task 1: Adapt and verify the remote Quran service

**Files:**
- Modify: `tests/quranApi.test.js`
- Modify: `src/mobile/services/quranApi.js`

**Interfaces:**
- Produces: `globalNumberToVerseKey(globalNumber) -> { surahNumber, ayahNumber }`
- Preserves: `fetchRandomAyahs`, `formatApiAyah`, `pickRandomNumbers`, `AyahFetchError`, and `AyahExhaustedError`

- [ ] **Step 1: Write failing tests**

Add tests asserting that global numbers `1`, `7`, `8`, `262`, and `6236` map respectively to `1:1`, `1:7`, `2:1`, `2:255`, and `114:6`. Change API fixtures to:

```js
{
  surahNo: 2,
  ayahNo: 255,
  surahNameArabic: 'البقرة',
  arabic1: 'نَصٌّ قَصِيرٌ'
}
```

Assert requested URLs use `https://quranapi.pages.dev/api/2/255.json` and that mismatched chapter/verse responses are rejected.

- [ ] **Step 2: Verify RED**

Run `node --test tests/quranApi.test.js` and confirm failures mention the missing `globalNumberToVerseKey` export or the old response shape.

- [ ] **Step 3: Implement the minimal adapter**

Add the 114 numeric chapter sizes, convert global numbers by subtracting chapter sizes, build the new URL, and pass the requested global number into response formatting. Validate `surahNo`, `ayahNo`, `surahNameArabic`, and `arabic1`, then emit the unchanged internal ayah model.

- [ ] **Step 4: Verify GREEN**

Run `npm test` and require all tests to pass.

- [ ] **Step 5: Verify live API**

Run a live `fetchRandomAyahs({ count: 3 })` smoke test and confirm three unique results no longer than 280 characters.

### Task 2: Build, install, and verify the standalone Android app

**Files:**
- Generate: `android/app/build/outputs/apk/release/app-release.apk`

**Interfaces:**
- Consumes: the verified JavaScript service and existing Android Release configuration
- Produces: a signed standalone arm64 APK installed on the authorized device

- [ ] **Step 1: Build Release**

Run `NODE_ENV=production ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon --max-workers=2` with valid Android SDK environment variables. Require `BUILD SUCCESSFUL`.

- [ ] **Step 2: Verify APK contents and signature**

Use `apksigner verify --verbose` and `unzip -l` to confirm valid v2 signing and `assets/index.android.bundle`.

- [ ] **Step 3: Install on the authorized device**

Resolve the current serial for model `SM_X510`, then run `adb -s <serial> install -r android/app/build/outputs/apk/release/app-release.apk`. Require `Success`.

- [ ] **Step 4: Launch and inspect logs**

Clear logcat, launch `com.qurandaily.tweet/.MainActivity`, wait for the request lifecycle, and inspect logs/network events. Confirm the app process resolves the new hostname and does not report an uncaught JS or TLS/network error.

- [ ] **Step 5: Report handoff**

Provide the APK path, test count, build result, install result, and any remaining environmental warnings.
