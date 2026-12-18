# docs/superpowers/plans

## Overview

يحتوي هذا المجلد على خطط التنفيذ المرحلية التاريخية المُنشأة خلال أغسطس 2026 (`2026-08-03` و`2026-08-04`) لتوثيق خطوات الانتقال من قائمة الآيات المحلية إلى الجلب الحصري عبر الشبكة ومنع إعادة نشر الآيات، ثم تكييف نقطة نهاية API القرآنية لحل تعارض اتصال IPv6 على Android.

## Interface

- [`2026-08-03-remote-quran-ayahs.md`](./2026-08-03-remote-quran-ayahs.md): خطة تنفيذية من 4 مهام (`Task 1`–`Task 4`) تصف إنشاء خدمة `quranApi.js` (بثوابت `TOTAL_AYAHS = 6236`، و`MAX_POST_LENGTH = 280`، و`DEFAULT_BATCH_SIZE = 6`، و`DEFAULT_MAX_BATCHES = 4`، و`DEFAULT_TIMEOUT_MS = 8000` ومصدر `api.alquran.cloud` آنذاك)، وإنشاء تخزين `publishedAyahs.js` ومعاملة النشر `publishAyah.js`، وربط `HomeScreen` و`AyahCard` و`ActionButton` مع إزالة `src/mobile/data/ayahs.js`، ثم إضافة سكربت `test` في `package.json`.
- [`2026-08-04-quran-api-network-compatibility.md`](./2026-08-04-quran-api-network-compatibility.md): خطة تنفيذية من مهمتين (`Task 1`–`Task 2`) لاستبدال `api.alquran.cloud` بنطاق `https://quranapi.pages.dev/api/{surah}/{ayah}.json` عبر الدالة `globalNumberToVerseKey(globalNumber)` ومصفوفة أعداد آيات السور الـ 114، مع تحديث اختبارات `tests/quranApi.test.js` وبناء حزمة Android `arm64-v8a` والتحقق منها على الجهاز.

## Invariants

- تمثل هاتان الخطتان **مرحلتين تاريخيتين مبكرتين** (`2026-08-03` و`2026-08-04`)، وقد تطور التنفيذ الفعلي في المستودع لاحقًا في عدة جوانب يجب عدم افتراض تطابقها الحرفي مع الخطتين:
  - نقطة النهاية `api.alquran.cloud` الواردة في خطة `2026-08-03` استُبدلت لاحقًا في خطة `2026-08-04` وفي [`quranApi.js`](../../../src/mobile/services/quranApi.js) بنقطة `https://quranapi.pages.dev/api` مع إضافة `fetchAyahByGlobalNumber`.
  - تحوّل [`publishedAyahs.js`](../../../src/mobile/storage/publishedAyahs.js) إلى مُغلِّف لنسخة `AsyncStorage` من [`createPublishedAyahsStore.js`](../../../src/mobile/storage/createPublishedAyahsStore.js) (مع `writeQueue` تسلسلية و`PublishedAyahsStorageError`)، وأُضيف مخزن السجل الغني [`publishedHistory.js`](../../../src/mobile/storage/publishedHistory.js) بمفتاح `@balaghu/published-ayah-history-v1` مع تمرير `historyStore` اختياريًا في [`publishAyah.js`](../../../src/mobile/services/publishAyah.js).
  - توسّعت الشيفرة بعد أغسطس 2026 لتشمل إعدادات المستخدم (`homeAyahCount` من `3` أو `5`)، والتذكيرات اليومية عبر `react-native-notify-kit` (بما فيها الثابت الاختباري `FALLBACK_TEST_AYAH` في [`reminderPlanner.js`](../../../src/mobile/notifications/reminderPlanner.js))، وويدجت أندرويد عبر [`widgetSync.js`](../../../src/mobile/services/widgetSync.js).
  - بينما تنص خطة `2026-08-04` على بناء APK عبر `./gradlew app:assembleRelease` محليًا، يعتمد سير عمل البناء الحالي للمشروع على **EAS Build** السحابي مع استبعاد `/android` في [`.easignore`](../../../.easignore).
- الثوابت الأساسية لمنع التكرار (نطاق `1..6236`، حد `280` حرفًا في X، ومفتاح `@balaghu/published-ayah-numbers-v1`) بقيت محفوظة في التنفيذ الحالي.

## Side Effects

- لا توجد آثار جانبية تشغيلية؛ يحتوي المجلد على ملفات Markdown توثيقية ساكنة فقط.

## Verification

- لا يوجد أمر اختبار آلي خاص بمحتوى الخطط؛ لمطابقة العقود البرمجية الحالية التي أشارت إليها الخطتان، شغّل:
  - `npm test` (ينفذ `node --test`)
