# `src/mobile/storage`

## Overview
تدير حزمة `src/mobile/storage` التخزين المحلي الدائم في التطبيق عبر `@react-native-async-storage/async-storage`. تتّبع الحزمة نمط فصل المصانع القابلة للاختبار (`create*Store.js` التي تقبل أي محوّل تخزين متوافق `{ getItem, setItem }`) عن نسخ الـ Singleton الجاهزة للاستخدام في التطبيق (`appSettings.js`، `publishedAyahs.js`، `publishedHistory.js`، `reminderState.js`).

## Interface
### مخزن إعدادات التطبيق (`createAppSettingsStore.js` و`appSettings.js`)
- `[createAppSettingsStore.js:APP_SETTINGS_KEY]`: مفتاح التخزين `'@balaghu/app-settings-v1'`.
- الثوابت المجمّدة للخيارات المسموحة: `[createAppSettingsStore.js:THEME_PREFERENCES]` (`['system', 'light', 'dark']`)، `[createAppSettingsStore.js:THEME_PRESET_OPTIONS]` (`[...THEME_PRESET_IDS, 'custom']` المستوردة من [../theme/README.md](../theme/README.md))، `[createAppSettingsStore.js:AYAH_FONT_SIZES]` (`['small', 'medium', 'large']`)، `[createAppSettingsStore.js:HOME_AYAH_COUNTS]` (`[3, 5]`)، `[createAppSettingsStore.js:REMINDER_INTERVAL_OPTIONS]` (`[1, 2, 3]`)، `[createAppSettingsStore.js:WIDGET_UPDATE_INTERVAL_OPTIONS]` (`[1, 6, 24]`).
- `[createAppSettingsStore.js:AppSettingsStorageError]`: صنف خطأ فرعي (`name: 'AppSettingsStorageError'`، `code: 'APP_SETTINGS_STORAGE_FAILED'`).
- `[createAppSettingsStore.js:createDefaultAppSettings]`: دالة تعيد القيم الافتراضية لإعدادات التطبيق (١١ حقلًا: `themePreference: 'system'`، `themePreset: 'pine'`، `customAccentColor: '#1F7A5C'`، `ayahFontSize: 'medium'`، `homeAyahCount: 3`، `remindersEnabled: true`، `reminderIntervalHours: 1`، `activeHoursEnabled: false`، `activeStartHour: 8`، `activeEndHour: 22`، `widgetUpdateHours: 6`).
- `[createAppSettingsStore.js:normalizeAppSettings]`: دالة تطبّع وتتحقق من صحة كل حقل في الإعدادات (وتستخدم `[colors.js:normalizeHexColor]` من [../theme/README.md](../theme/README.md) للون المخصّص).
- `[createAppSettingsStore.js:createAppSettingsStore]`: مصنع `createAppSettingsStore(storage)` يعيد `{ load, update, updateSettings, reset }`.
- `[appSettings.js:appSettings]`: نسخة Singleton مربوطة بـ `AsyncStorage`.

### مخزن أرقام الآيات المنشورة (`createPublishedAyahsStore.js` و`publishedAyahs.js`)
- `[createPublishedAyahsStore.js:PUBLISHED_AYAHS_KEY]`: مفتاح التخزين `'@balaghu/published-ayah-numbers-v1'`.
- `[createPublishedAyahsStore.js:PublishedAyahsStorageError]`: صنف خطأ فرعي (`name: 'PublishedAyahsStorageError'`، `code: 'PUBLISHED_AYAHS_STORAGE_FAILED'`).
- `[createPublishedAyahsStore.js:createPublishedAyahsStore]`: مصنع `createPublishedAyahsStore(storage)` يعيد `{ load, add, remove }` لإدارة مصفوفة أرقام الآيات المنشورة (١..٦٢٣٦).
- `[publishedAyahs.js:publishedAyahs]`: نسخة Singleton مربوطة بـ `AsyncStorage`.

### مخزن سجل المنشورات التفصيلي (`createPublishedHistoryStore.js` و`publishedHistory.js`)
- `[createPublishedHistoryStore.js:PUBLISHED_HISTORY_KEY]`: مفتاح التخزين `'@balaghu/published-ayah-history-v1'`.
- `[createPublishedHistoryStore.js:PublishedHistoryStorageError]`: صنف خطأ فرعي (`name: 'PublishedHistoryStorageError'`، `code: 'PUBLISHED_HISTORY_STORAGE_FAILED'`).
- `[createPublishedHistoryStore.js:normalizeHistoryEntry]`: دالة تتحقق من لقطة الآية عبر `[createReminderStateStore.js:normalizeAyahSnapshot]` وتطبّع الطابع الزمني `publishedAt`.
- `[createPublishedHistoryStore.js:createPublishedHistoryStore]`: مصنع `createPublishedHistoryStore(storage)` يعيد `{ load, upsert, mergeMissing, remove }`.
- `[publishedHistory.js:publishedHistory]`: نسخة Singleton مربوطة بـ `AsyncStorage`.

### مخزن حالة التذكيرات اليومية ولقطة الآية المشتركة (`createReminderStateStore.js` و`reminderState.js`)
- `[createReminderStateStore.js:REMINDER_STATE_KEY]`: مفتاح التخزين `'@balaghu/daily-reminder-state-v1'`.
- `[createReminderStateStore.js:ReminderStateStorageError]`: صنف خطأ فرعي (`name: 'ReminderStateStorageError'`، `code: 'REMINDER_STATE_STORAGE_FAILED'`).
- `[createReminderStateStore.js:isValidAyahSnapshot]` و`[createReminderStateStore.js:normalizeAyahSnapshot]`: دوالّ تحقق وتطبيع للقطة الآية ذات الحقول السبعة (`id`, `globalNumber`, `surah`, `number`, `reference`, `text`, `tweetText`).
- `[createReminderStateStore.js:createDefaultReminderState]`: دالة تعيد الحالة الافتراضية `{ pausedDate: null, availableAyahs: [], activeAyahGlobalNumber: null, nextTriggerAt: null }`.
- `[createReminderStateStore.js:createReminderStateStore]`: مصنع `createReminderStateStore(storage)` يعيد `{ load, update, saveAvailableAyahs, setActiveAyah, setScheduleState, pauseForDate, clearPause }`.
- `[reminderState.js:reminderState]`: نسخة Singleton مربوطة بـ `AsyncStorage`.

### المستدعون داخل التطبيق
- `src/mobile/screens/HomeScreen.js` (`appSettings`, `publishedAyahs`, `publishedHistory`, `createDefaultAppSettings`) و`SettingsScreen.js` (`publishedHistory` الممرّر لـ `PublishedHistoryView`).
- `src/mobile/services/createWidgetSync.js` و`widgetSync.js` (`normalizeAyahSnapshot`, `createDefaultAppSettings`, `publishedAyahs`, `publishedHistory`).
- `src/mobile/notifications/`: تستورد `dailyAyahReminders.js` المخازن الأربعة (`appSettings`, `publishedAyahs`, `publishedHistory`, `reminderState`)، وتستورد `createReminderController.js` دالة `createDefaultAppSettings`، بينما تستورد `reminderPlanner.js` دالتَي `createDefaultAppSettings` و`normalizeAyahSnapshot`.

## Invariants
- تتحقق جميع المصانع الأربعة عند الإنشاء من وجود `storage` ودالتَي `getItem` و`setItem`، وإلا ترمي `TypeError('A compatible storage adapter is required')` متزامنًا.
- تستخدم جميع المخازن طابور كتابة تسلسلي داخلي (`writeQueue`) بتسلسل FIFO مع تفادي تعطل الطابور عند فشل عملية سابقة (`operation.catch(() => undefined)`).
- `[createAppSettingsStore.js:normalizeAppSettings]`: يرمي `AppSettingsStorageError` إذا لم يكن الإدخال كائنًا غير مصفوفي، ويسقط الحقول غير الصالحة أو الناقصة منفردةً إلى قيم `createDefaultAppSettings()`، ويتحقق من صحة ساعات النشاط (`0..23`) عبر `isValidHour`. وعند `update()` يتم التعافي من `AppSettingsStorageError` في القراءة بالرجوع إلى الإعدادات الافتراضية.
- `[createPublishedAyahsStore.js:normalizeStoredNumbers]`: يرمي `PublishedAyahsStorageError` إذا لم تكن القيمة مصفوفة، ويقصر الأرقام على الأعداد الصحيحة بين `1..6236` مع منع التكرار. وعلى عكس المخازن الأخرى، فإن `update()` في `createPublishedAyahsStore.js` **لا يبتلع** خطأ `PublishedAyahsStorageError` عند القراءة حتى لا تُستبدل البيانات التالفة بمصفوفة فارغة. وترفض `add` و`remove` الأرقام غير الصحيحة أو خارج النطاق بـ `TypeError('Invalid global ayah number')`.
- `[createPublishedHistoryStore.js:upsert]` و`mergeMissing`: يستبعد `normalizeHistoryEntry` أي سجل لا ينجح في `[createReminderStateStore.js:normalizeAyahSnapshot]`؛ تحفظ `upsert` أحدث آية في مقدمة المصفوفة (`most-recent-first`) دون تكرار لـ `globalNumber`، بينما تضيف `mergeMissing` الآيات الغائبة فقط دون الكتابة على التخزين إذا كانت المدخلات فارغة. وترفض `remove` أي رقم ليس عددًا صحيحًا `>= 1` بـ `TypeError('Invalid global ayah number')` (دون فحص الحد الأعلى `<= 6236` بخلاف `createPublishedAyahsStore.remove`).
- `[createReminderStateStore.js:normalizeAyahSnapshot]`: يحتفظ صراحةً بـ ٧ حقول مسموحة فقط ويحذف أي حقول زائدة، مع اشتراط عدد صحيح `1..6236` لـ `globalNumber` ونصوص غير فارغة للحقول الستة الأخرى.
- `[createReminderStateStore.js:normalizeReminderState]`: يفرض مطابقة `pausedDate` لصيغة `YYYY-MM-DD` (`/^\d{4}-\d{2}-\d{2}$/`)، وتتحقق `pauseForDate` من ذلك بـ `TypeError('Invalid local date key')`.

## Side Effects
- `[appSettings.js:appSettings]` و`[createAppSettingsStore.js:createAppSettingsStore]`: يقرأ ويكتب بصيغة JSON تحت المفتاح `'@balaghu/app-settings-v1'` عبر `storage.getItem` و`storage.setItem` (دون استدعاء `removeItem`).
- `[publishedAyahs.js:publishedAyahs]` و`[createPublishedAyahsStore.js:createPublishedAyahsStore]`: يقرأ ويكتب مصفوفة أرقام JSON تحت المفتاح `'@balaghu/published-ayah-numbers-v1'` (حتى `add` يعيد كتابة المصفوفة بعد التحقق عبر `update()`).
- `[publishedHistory.js:publishedHistory]` و`[createPublishedHistoryStore.js:createPublishedHistoryStore]`: يقرأ ويكتب مصفوفة كائنات JSON تحت المفتاح `'@balaghu/published-ayah-history-v1'` (باستثناء `upsert` مع مدخل غير صالح أو `mergeMissing` لمصفوفة فارغة حيث لا تقع كتابة).
- `[reminderState.js:reminderState]` و`[createReminderStateStore.js:createReminderStateStore]`: يقرأ ويكتب كائن حالة JSON تحت المفتاح `'@balaghu/daily-reminder-state-v1'` عبر `storage.getItem` و`storage.setItem`.

## Verification
- Run: `npm test`
- ملفات الاختبار المرتبطة: `../../../tests/appSettings.test.js`، `../../../tests/publishedAyahs.test.js`، `../../../tests/publishedHistory.test.js`، `../../../tests/reminderState.test.js`
