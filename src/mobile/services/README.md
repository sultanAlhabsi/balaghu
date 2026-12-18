# `src/mobile/services`

## Overview
تضم حزمة `src/mobile/services` طبقة الخدمات والتكاملات الخارجية في تطبيق «بلّغوا عني ولو آية»، وتشمل:

- جلب الآيات القرآنية العشوائية والمحددة من واجهة برمجة التطبيقات البعيدة وتنسيقها للنشر (`quranApi.js`) — وهو البديل المعتمد للمصدر المحلي السابق في `../data/` (`ayahs.js`).
- تنسيق عملية النشر المعاملاتية على منصة X مع الحفظ والتراجع عند الفشل (`publishAyah.js`).
- مزامنة حالة الآيات المنشورة وإعدادات السمة مع ويدجت الشاشة الرئيسية على أندرويد واستهلاك الآيات المنشورة من الويدجت (`createWidgetSync.js` و`widgetSync.js`).

## Interface
### `quranApi.js`
عميل HTTP مستقل (بدون أي استيرادات خارجية أو داخلية):
- `[quranApi.js:TOTAL_AYAHS]`: ثابت مُصدَّر قيمته `6236`.
- `[quranApi.js:MAX_POST_LENGTH]`: ثابت مُصدَّر قيمته `280` حرفًا.
- `[quranApi.js:AyahFetchError]`: صنف خطأ مُصدَّر (`name: 'AyahFetchError'`، `code: 'AYAH_FETCH_FAILED'`، الرسالة الافتراضية `'تعذر تحميل الآيات'`).
- `[quranApi.js:AyahExhaustedError]`: صنف خطأ مُصدَّر (`name: 'AyahExhaustedError'`، `code: 'AYAH_EXHAUSTED'`، الرسالة الافتراضية `'لا توجد آيات جديدة متاحة'`).
- `[quranApi.js:globalNumberToVerseKey]`: دالة تحوّل الرقم الشامل للآية (`1..6236`) إلى `{ surahNumber, ayahNumber }` اعتمادًا على المصفوفة المجمّدة `SURAH_AYAH_COUNTS` (١١٤ سورة).
- `[quranApi.js:formatApiAyah]`: دالة تتحقق من استجابة الخادم (`{ surahNo, ayahNo, surahNameArabic, arabic1 }`) وتعيد الكائن المنسق ذا الحقول السبعة القياسية + `tweetLength` (مثال لآية الكرسي `2:255`: `{ id: '2:255', globalNumber: 262, surah: 'البقرة', number: '٢٥٥', reference: 'آية ٢٥٥', text: '...', tweetText: 'يقول النبي ﷺ : «بلغوا عني ولو آية»\\n\\n﴿ ... ۝٢٥٥﴾\\n\\n#بلغوا_عنّي_ولو_آية\\n#سورة_البقرة', tweetLength: ... }`).
- `[quranApi.js:pickRandomNumbers]`: دالة تختار `count` أرقام عشوائية فريدة خارج `excludedNumbers` باستخدام سبر خطي دائري (Linear Probing) على النطاق `1..6236`.
- `[quranApi.js:fetchAyahByGlobalNumber]`: دالة غير متزامنة `fetchAyahByGlobalNumber(globalNumber, { fetchImpl = globalThis.fetch, requestTimeoutMs = 8000 } = {})` تجلب آية واحدة عبر `GET https://quranapi.pages.dev/api/${surahNumber}/${ayahNumber}.json`.
- `[quranApi.js:fetchRandomAyahs]`: دالة غير متزامنة `fetchRandomAyahs({ count = 3, excludedNumbers = [], fetchImpl = globalThis.fetch, random = Math.random, requestTimeoutMs = 8000, batchSize = 6, maxBatches = 4 } = {})` تجلب دفعات متوازية حتى تحقق `count` آيات صالحة طول منشورها `<= 280`.

### `publishAyah.js`
- `[publishAyah.js:publishAyah]`: دالة غير متزامنة مُصدَّرة `publishAyah({ ayah, store, historyStore = null, openCompose })` تحفظ الرقم في `store` أولًا، ثم تضيف السجل اختياريًا عبر `historyStore.upsert(ayah)` وتستدعي `openCompose(ayah.tweetText)`، وتطبّق التراجع عند فشل الخطوات اللاحقة.

### `createWidgetSync.js` و`widgetSync.js`
تستورد `createWidgetSync.js` الدوال `[colors.js:getTheme]` من [../theme/README.md](../theme/README.md)، و`[createReminderStateStore.js:normalizeAyahSnapshot]` و`[createAppSettingsStore.js:createDefaultAppSettings]` من [../storage/README.md](../storage/README.md):
- `[createWidgetSync.js:buildWidgetSyncPayload]`: دالة تُعدّ الحمولة `{ ayahs, publishedNumbers, widgetUpdateHours, theme: { themePreference, light, dark } }` حيث يحتوي كل من `light` و`dark` على ١٠ ألوان منتقاة عبر `pickWidgetPalette`.
- `[createWidgetSync.js:reconcileWidgetPublishedAyahs]`: دالة غير متزامنة `reconcileWidgetPublishedAyahs({ pendingAyahs = [], publishedStore, historyStore = null } = {})` تُرحّل الآيات المنشورة من الويدجت إلى `publishedStore` و`historyStore` وتعيد مصفوفة أرقامها المتزامنة.
- `[createWidgetSync.js:createWidgetSyncService]`: مصنع يلف الجسر الأصلي ويُرجع `{ sync, refreshNow, consumePendingPublished }` مع بدائل آمنة عند غياب الجسر (`false` أو `[]`).
- `[widgetSync.js:widgetSync]`: نسخة Singleton تربط `createWidgetSyncService` بدوال الجسر في `../../../modules/balaghu-widget/index.js` (`syncWidgetState`، `refreshWidgetNow`، `consumePendingPublishedAyahs`) وبالمخزنين `[publishedAyahs.js:publishedAyahs]` و`[publishedHistory.js:publishedHistory]` من [../storage/README.md](../storage/README.md).

### المستدعون (Callers)
- `src/mobile/screens/HomeScreen.js`: يستدعي `fetchRandomAyahs`, `AyahExhaustedError`, `publishAyah`, و`widgetSync` (`sync`, `consumePendingPublished`, `refreshNow`).
- `src/mobile/screens/SettingsScreen.js`: يستدعي `fetchAyahByGlobalNumber` (يمرّرها كخاصية `lookupAyah` إلى `PublishedHistoryView`) ويتلقى `onRefreshWidget` (`widgetSync.refreshNow`).
- `src/mobile/components/PublishedHistoryView.js`: يستورد `globalNumberToVerseKey` ويستدعي `lookupAyah`.
- `src/mobile/notifications/createReminderController.js`: يستورد `[publishAyah.js:publishAyah]` لتنفيذ النشر من إشعارات التذكير (بينما لا تجلب وحدة الإشعارات الآيات من الشبكة مباشرةً، بل تتسلّمها من `HomeScreen.js` عبر `syncAppAyahs`).

## Invariants
- `[quranApi.js:globalNumberToVerseKey]`: يرمي `TypeError('Invalid global ayah number')` لأي رقم غير صحيح أو خارج `1..6236`.
- `[quranApi.js:formatApiAyah]`: يتحقق من تطابق `data.surahNo` و`data.ayahNo` مع الرقم المتوقع وخلو `arabic1` و`surahNameArabic` من الفراغ، ويحذف التشكيل (`[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]`) وبادئة `سورة ` ويبدّل `ٱ` إلى `ا` والمسافات إلى `_` في الوسم، وإلا يرمي `[quranApi.js:AyahFetchError]`.
- `[quranApi.js:fetchAyah]`: يفرض مهلة `AbortController` لكل طلب (افتراضيًا `8000` مللي ثانية) مع تنظيف المؤقّت في `finally`، ويحوّل أي فشل شبكة أو إلغاء أو تحليل JSON إلى `AyahFetchError` (بدون قائمة آيات احتياطية محلية).
- `[quranApi.js:fetchRandomAyahs]`: يتحقق مسبقًا من كفاية الآيات المتاحة (`TOTAL_AYAHS - attempted.size < count` يرمي `[quranApi.js:AyahExhaustedError]`)، ولا يعيد محاولة أي رقم جُرب في دفعة سابقة، ويرمي `AyahFetchError` فورًا إذا فشلت جميع طلبات دفعة كاملة أو إذا لم يكتمل العدد المطلوب بطول `<= 280` حرفًا خلال `maxBatches` (افتراضيًا ٤ دفعات × ٦ طلبات = ٢٤ طلبًا كحد أقصى).
- `[publishAyah.js:publishAyah]`: يتحقق من صلاحية `ayah.globalNumber` (`1..6236`)، ونص `ayah.tweetText` غير الفارغ، ودوال `store` و`openCompose` (و`historyStore` إن وُجد) قبل أي تعديل (`TypeError('Invalid publish ayah dependencies')`)؛ يلتزم بالترتيب الصارم `store.add` ثم `historyStore.upsert` ثم `openCompose`، وإذا فشل `upsert` أو `openCompose` يزيل الرقم عبر `store.remove` ويزيل السجل بأفضل جهد عبر `historyStore.remove(...).catch(() => undefined)` ثم يعيد رمي الخطأ الأصلي.
- `[createWidgetSync.js:buildWidgetSyncPayload]`: ينقي الآيات عبر `normalizeAyahSnapshot` ويسقط ما يتجاوز `280` حرفًا، ويزيل تكرار أرقام الآيات المنشورة ضمن `1..6236`، ويدمج الإعدادات مع الافتراضي لحساب لوحتي الفاتح والداكن.
- `[createWidgetSync.js:createWidgetSyncService]` و`[widgetSync.js:widgetSync]`: يوفّران حراسة عند غياب الجسر أو عدم توفر الوحدة الأصلية `'BalaghuWidget'` (في غير Android)، حيث تعيد دوال `modules/balaghu-widget/index.js` القيم `false` أو `[]` بأمان.

## Side Effects
- `[quranApi.js:fetchAyahByGlobalNumber]` و`[quranApi.js:fetchRandomAyahs]`: يُجريان طلبات شبكة `HTTP GET` إلى `https://quranapi.pages.dev/api/{surahNumber}/{ayahNumber}.json` مع مؤقّتات `setTimeout`/`clearTimeout` لـ `AbortController`.
- `[publishAyah.js:publishAyah]`: يكتب (وقد يتراجع بالحذف) في `store` و`historyStore` (تخزين `AsyncStorage` للمفاتيح `@balaghu/published-ayah-numbers-v1` و`@balaghu/published-ayah-history-v1`) ثم يفتح شاشة النشر عبر `openCompose`.
- `[createWidgetSync.js:reconcileWidgetPublishedAyahs]` و`[widgetSync.js:widgetSync]`: يقرآن ويعدّلان `AsyncStorage` عبر `publishedAyahs.add` و`publishedHistory.upsert`، ويتصلان بالوحدة الأصلية على أندرويد (`BalaghuWidget`) لكتابة التفضيلات المشتركة `balaghu_widget_prefs` وجدولة مهام `WorkManager` (`BalaghuWidgetWorker`) وتحديث `RemoteViews` للويدجت وسحب ومسح قائمة `pending_published_json`.

## Verification
- Run: `npm test`
- ملفات الاختبار المرتبطة: `../../../tests/quranApi.test.js`، `../../../tests/publishAyah.test.js`، `../../../tests/widgetSync.test.js`
