# Balaghu Android Widget Package (`com.qurandaily.widget`)

## Overview

تُشكّل هذه الحزمة النواة الأصلية (Native Kotlin) لويدجت الشاشة الرئيسية لتطبيق «بلغوا» على نظام أندرويد. تتولى الحزمة ربط طبقة JavaScript في Expo بحالة الويدجت المحلية، وإدارة تخزين الآيات المنشورة والمخبأة وتفضيلات المظهر عبر `SharedPreferences`، وتنفيذ التحديث الدوري والتعبئة الخلفية عبر `WorkManager`، ورسم تخطيطات الويدجت المتكيفة مع المقاسات والسمتين الفاتحة والداكنة باستخدام خط `AmiriQuran-Regular.ttf`، ومعالجة تفاعلات المستخدم لفتح التطبيق أو تدوير الآية أو نشرها مباشرة عبر منصة X مع حفظ قائمة انتظار للمزامنة اللاحقة.

## Interface

### 1. جسر Expo (`BalaghuWidgetModule.kt`)
- `[BalaghuWidgetModule.kt:BalaghuWidgetModule]`: وحدة Expo Kotlin مسجّلة بالاسم `"BalaghuWidget"` في `[BalaghuWidgetModule.kt:definition]`.
- `[BalaghuWidgetModule.kt:syncStateAsync]`: دالة غير متزامنة تستقبل `jsonPayload: String`، وتحدّث المخزن عبر `[BalaghuWidgetStore.kt:syncFromAppPayload]`، وإذا تحققت `[BalaghuWidgets.kt:hasAnyActive]` (وجود أي ويدجت من النوعين) تُعيد جدولة العمل الدوري وتُحدّث كل مثيلات الويدجت النشطة، وتُعيد `true`.
- `[BalaghuWidgetModule.kt:refreshNowAsync]`: دالة غير متزامنة تُدوّر الآية الحالية عبر `[BalaghuWidgetStore.kt:rotateToNextAyah]`، وتُحدّث كل أنواع الويدجت عبر `[BalaghuWidgets.kt:updateAll]`، وتُجدول تعبئة فورية عبر `[BalaghuWidgetWorker.kt:enqueueImmediateReplenish]`، وتُعيد `true`.
- `[BalaghuWidgetModule.kt:consumePendingPublishedAsync]`: دالة غير متزامنة تستدعي `[BalaghuWidgetStore.kt:consumePendingPublishedJson]` لإرجاع مصفوفة JSON النصية للآيات المنشورة من الويدجت وتفريغ قائمة الانتظار.

### 2. مزوّد الويدجت ونشاط النشر (`BalaghuAyahWidgetProvider.kt` و `BalaghuWidgetActionActivity.kt`)
- `[BalaghuAyahWidgetProvider.kt:BalaghuAyahWidgetProvider]`: فئة `AppWidgetProvider` تُدير دورة حياة الويدجت:
  - `[BalaghuAyahWidgetProvider.kt:onEnabled]`: عند تفعيل أول ويدجت، تقرأ دورية التحديث وتُشغّل `[BalaghuWidgetWorker.kt:schedulePeriodic]` و`[BalaghuWidgetWorker.kt:enqueueImmediateReplenish]`.
  - `[BalaghuAyahWidgetProvider.kt:onDisabled]`: عند إزالة آخر ويدجت من هذا النوع، تُلغي العمل الدوري فقط إذا لم يبقَ أي ويدجت من النوعين (`[BalaghuWidgets.kt:hasAnyActive]`) عبر `[BalaghuWidgetWorker.kt:cancelPeriodic]`.
  - `[BalaghuAyahWidgetProvider.kt:onUpdate]`: تُجدّد الجدولة الدورية وتُعيد رسم `appWidgetIds` عبر `[BalaghuAyahWidgetProvider.kt:renderWidgets]`.
  - `[BalaghuAyahWidgetProvider.kt:onAppWidgetOptionsChanged]`: تُعيد بناء `RemoteViews` للويدجت المُغيّر حجمه عبر `[BalaghuWidgetRenderer.kt:buildRemoteViews]`.
  - `[BalaghuAyahWidgetProvider.kt:onReceive]`: تستقبل البث `[BalaghuAyahWidgetProvider.kt:ACTION_REFRESH_AYAH]` (`"com.qurandaily.widget.ACTION_REFRESH_AYAH"`) لتدوير الآية وتحديث الواجهة وطلب تعبئة جديدة.
  - `[BalaghuAyahWidgetProvider.kt:updateAllWidgets]`: دالة مرافقة لتحديث كل مثيلات هذا النوع.
- `[BalaghuWidgets.kt:BalaghuWidgets]`: نقطة التوزيع المشتركة لكل أنواع الويدجت: `[BalaghuWidgets.kt:hasAnyActive]` يفحص وجود أي مثيل للنوعين، و`[BalaghuWidgets.kt:updateAll]` يعيد رسم النوعين معًا. تستدعيها `BalaghuWidgetModule` و`BalaghuWidgetWorker` و`BalaghuWidgetActionActivity` و`onReceive` بدل استدعاء مزوّد بعينه.
- `[BalaghuOrnateWidgetProvider.kt:BalaghuOrnateWidgetProvider]`: مزوّد الويدجت الثانية «آية مزخرفة» (`res/xml/balaghu_ornate_widget_info.xml`، حجم افتراضي 4×3 خلايا مع معاينة `balaghu_ornate_widget_preview` على Android 12+). تشارك الويدجت الأولى الآية الحالية والسمة والعامل الدوري من `BalaghuWidgetStore`، لذا يدوّر زر التحديث في أيٍّ منهما الآية في كلتيهما. يعيد زر التحديث استخدام البث `ACTION_REFRESH_AYAH` المسجّل على `BalaghuAyahWidgetProvider`، ويعيد زر النشر استخدام `BalaghuWidgetActionActivity`.
- `[BalaghuOrnateWidgetRenderer.kt:BalaghuOrnateWidgetRenderer]`: يرسم الويدجت المزخرفة في صورة `Bitmap` واحدة: أرضية متدرجة قطريًا من `card` إلى مزيج `card`/`brandSurface` مع توهج شعاعي بلون `accent`، وشبكة خافتة من النجوم الثمانية (خاتم)، وإطار داخلي مزدوج، وشريطان زخرفيان (نجمة ركنية — خط متلاشٍ — معيّن)، وخرطوشة اسم السورة بخط `IBMPlexSansArabic-Bold`، ونص الآية بخط `AmiriQuran` بحجم يتقلص تلقائيًا ليلائم المساحة. الزرّان (تحديث ونشر) عناصر حقيقية دائرية أسفل المنتصف، ويُخفيان في المقاس المضغوط (عرض < 200dp أو ارتفاع < 150dp). ميزانية الذاكرة: 1.1 مليون بكسل موزعة على أحجام `OPTION_APPWIDGET_SIZES` (بحد أقصى حجمان).
- `[BalaghuWidgetActionActivity.kt:BalaghuWidgetActionActivity]`: نشاط (`Activity`) شفاف يُفتح عند الضغط على زر النشر:
  - `[BalaghuWidgetActionActivity.kt:ACTION_PUBLISH_AYAH]` (`"com.qurandaily.widget.ACTION_PUBLISH_AYAH"`) و`[BalaghuWidgetActionActivity.kt:EXTRA_AYAH_JSON]` (`"extra_ayah_json"`).
  - `[BalaghuWidgetActionActivity.kt:onCreate]`: يقرأ الآية من `EXTRA_AYAH_JSON` (أو يتراجع إلى `[BalaghuWidgetStore.kt:getCurrentAyah]`)، ويسجل نشرها عبر `[BalaghuWidgetStore.kt:recordPublishedFromWidget]`، ويحدّث الويدجت ويطلق التعبئة الفورية، ثم يفتح رابط `https://x.com/intent/tweet?text=<encoded tweetText>` عبر `Intent.ACTION_VIEW` (أو يفتح التطبيق الرئيسي احتياطيًا عند تعذر وجود معالج للرابط)، ثم يُنهي النشاط. *(ملاحظة: عملية النشر من الويدجت غير معاملاتية؛ أي أن تسجيل النشر لا يُتراجع عنه إذا تعذر فتح متصفح/تطبيق X، بخلاف `publishAyah.js` في تطبيق React Native).*

### 3. محرك الرسم والأحجام والروابط (`BalaghuWidgetRenderer.kt`)
- `[BalaghuWidgetRenderer.kt:BalaghuWidgetRenderer]` و`[BalaghuWidgetRenderer.kt:buildRemoteViews]`: يبني `RemoteViews` متكيفة مع الحجم والوضع الليلي.
  - على Android 12+ (`Build.VERSION_CODES.S`) يستخدم خريطة `AppWidgetManager.OPTION_APPWIDGET_SIZES` (`SizeF`)، وعلى الإصدارات الأقدم يستخدم `OPTION_APPWIDGET_MIN_WIDTH` (افتراضي `280`، حد أدنى `110f` dp) و`OPTION_APPWIDGET_MIN_HEIGHT` (افتراضي `140`، حد أدنى `100f` dp).
- مستويات المقاس والتخطيطات (`[BalaghuWidgetRenderer.kt:SizeTier]` و`[BalaghuWidgetRenderer.kt:resolveSizeTier]`):
  - `COMPACT` (`widthDp < 230f || heightDp < 125f`) -> `R.layout.balaghu_widget_compact`
  - `LARGE` (`heightDp >= 210f && widthDp >= 250f`) -> `R.layout.balaghu_widget_large`
  - `MEDIUM` (ما عدا ذلك) -> `R.layout.balaghu_widget_medium`
- مزامنة الألوان والخط (`[BalaghuWidgetRenderer.kt:isNightModeActive]` و`[BalaghuWidgetRenderer.kt:getQuranTypeface]`):
  - يختار `themeConfig.dark` أو `themeConfig.light` حسب `themePreference` (`"dark"`، `"light"`، أو نظام التشغيل عند `"system"`).
  - يرسم نص الآية `"﴿ ${ayah.text} ۝${ayah.number}﴾"` كصورة Bitmap بخط `"fonts/AmiriQuran-Regular.ttf"` (مع تراجع إلى `Typeface.SERIF`) عبر `[BalaghuWidgetRenderer.kt:renderAyahBitmap]` و`[BalaghuWidgetRenderer.kt:buildStaticLayout]`، ويلوّن خلفيات البطاقة والأزرار وعلامة العلامة التجارية والفاصل حسب `WidgetPalette`.
- إجراءات النقر (`PendingIntent` مع `FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE`):
  - `R.id.widget_root` (رمز `appWidgetId * 10 + 1`): `PendingIntent.getActivity` لفتح التطبيق الرئيسي عبر `getLaunchIntentForPackage`.
  - `R.id.btn_refresh` (رمز `appWidgetId * 10 + 2`): `PendingIntent.getBroadcast` إلى `BalaghuAyahWidgetProvider` بالإجراء `ACTION_REFRESH_AYAH` وURI العمق `"balaghu://widget/refresh/$appWidgetId"`.
  - `R.id.btn_publish` (رمز `appWidgetId * 10 + 3`): `PendingIntent.getActivity` إلى `BalaghuWidgetActionActivity` بالإجراء `ACTION_PUBLISH_AYAH` وURI العمق `"balaghu://widget/publish/$appWidgetId/${ayah.globalNumber}"` مع تمرير `EXTRA_AYAH_JSON`.

### 4. مخزن الحالة وطابور النشر (`BalaghuWidgetStore.kt`)
- نماذج البيانات:
  - `[BalaghuWidgetStore.kt:WidgetAyah]`: يضم (`id`, `globalNumber`, `surah`, `number`, `reference`, `text`, `tweetText`) مع `toJson` و`Companion.fromJson`.
  - `[BalaghuWidgetStore.kt:WidgetPalette]`: يضم 10 رموز لونية (`background`, `card`, `cardMuted`, `brandSurface`, `border`, `subtleBorder`, `text`, `mutedText`, `accent`, `accentText`) مع `[BalaghuWidgetStore.kt:WidgetPalette.parseColor]` و`DEFAULT_LIGHT` و`DEFAULT_DARK` و`fromJson`.
  - `[BalaghuWidgetStore.kt:WidgetThemeConfig]`: يضم (`themePreference`, `light`, `dark`) مع `DEFAULT` و`fromJson`.
- كائن `[BalaghuWidgetStore.kt:BalaghuWidgetStore]`:
  - `[BalaghuWidgetStore.kt:getUpdateHours]`، `[BalaghuWidgetStore.kt:getThemeConfig]`، `[BalaghuWidgetStore.kt:getCurrentAyah]`: قراءة إعدادات التحديث والسمة والآية الحالية غير المنشورة.
  - `[BalaghuWidgetStore.kt:syncFromAppPayload]`: مزامنة حزمة التطبيق (`ayahs`, `publishedNumbers`, `theme`, `widgetUpdateHours`) وحساب دورية التحديث الصالحة.
  - `[BalaghuWidgetStore.kt:rotateToNextAyah]`، `[BalaghuWidgetStore.kt:setCurrentAyahAndCache]`، `[BalaghuWidgetStore.kt:appendCachedAyahs]`: إدارة الآية المعروضة وقائمة الآيات المخبأة.
  - `[BalaghuWidgetStore.kt:recordPublishedFromWidget]` و`[BalaghuWidgetStore.kt:consumePendingPublishedJson]`: تسجيل الآية المنشورة محليًا وفي طابور الانتظار ثم استهلاك الطابور عند عودة التطبيق.
  - `[BalaghuWidgetStore.kt:fetchFreshAyahFromNetwork]`: جلب آية عشوائية غير منشورة من واجهة `quranapi.pages.dev`.

### 5. عامل الخلفية (`BalaghuWidgetWorker.kt`)
- `[BalaghuWidgetWorker.kt:BalaghuWidgetWorker]` و`[BalaghuWidgetWorker.kt:doWork]`: ينفّذ نمطي التشغيل حسب مفتاح الإدخال `[BalaghuWidgetWorker.kt:KEY_MODE]` (`"mode"`):
  - `[BalaghuWidgetWorker.kt:MODE_REPLENISH]` (`"replenish"`): يجلب آية جديدة (`maxAttempts = 5`) ويضيفها إلى المخزن المؤقت عبر `appendCachedAyahs`.
  - `[BalaghuWidgetWorker.kt:MODE_PERIODIC_ROTATE]` (`"periodic_rotate"`، الافتراضي): يجلب آية جديدة ويثبّتها عبر `setCurrentAyahAndCache` أو يتراجع إلى `rotateToNextAyah` عند فشل الشبكة، ثم يحدّث جميع الويدجت.
- دوال الجدولة (`companion object`):
  - `[BalaghuWidgetWorker.kt:schedulePeriodic]`: يجدول عملًا دوريًا فريدًا باسم `"balaghu_widget_periodic_refresh"` (`[BalaghuWidgetWorker.kt:PERIODIC_WORK_NAME]`) بسياسة `ExistingPeriodicWorkPolicy.UPDATE`.
  - `[BalaghuWidgetWorker.kt:cancelPeriodic]`: يلغي العمل الفريد `"balaghu_widget_periodic_refresh"`.
  - `[BalaghuWidgetWorker.kt:enqueueImmediateReplenish]`: يُضيف عملًا فوريًا لمرة واحدة باسم `"balaghu_widget_replenish"` (`[BalaghuWidgetWorker.kt:REPLENISH_WORK_NAME]`) بسياسة `ExistingWorkPolicy.KEEP` وشرط اتصال الشبكة `NetworkType.CONNECTED`.

## Invariants

- **تزامن التخزين ومفاتيح `SharedPreferences`**: جميع عمليات القراءة والتعديل في `[BalaghuWidgetStore.kt:BalaghuWidgetStore]` محمية بقفل `[BalaghuWidgetStore.kt:STORE_LOCK]` وتستخدم الملف `[BalaghuWidgetStore.kt:PREFS_NAME]` (`"balaghu_widget_prefs"`, `MODE_PRIVATE`) عبر `applicationContext` بالمفاتيح الستة فقط:
  - `[BalaghuWidgetStore.kt:KEY_AYAHS_JSON]` = `"cached_ayahs_json"`
  - `[BalaghuWidgetStore.kt:KEY_PUBLISHED_JSON]` = `"published_numbers_json"`
  - `[BalaghuWidgetStore.kt:KEY_CURRENT_AYAH_JSON]` = `"current_ayah_json"`
  - `[BalaghuWidgetStore.kt:KEY_PENDING_PUBLISHED_JSON]` = `"pending_published_json"`
  - `[BalaghuWidgetStore.kt:KEY_THEME_JSON]` = `"theme_config_json"`
  - `[BalaghuWidgetStore.kt:KEY_UPDATE_HOURS]` = `"widget_update_hours"`
- **حدود الآيات وطول المنشور**:
  - يجب أن يقع `globalNumber` ضمن `1..6236` (`[BalaghuWidgetStore.kt:TOTAL_AYAHS]`)، وتتحول الأرقام العامة إلى `(surahNo, ayahNo)` عبر جدول الـ 114 سورة `[BalaghuWidgetStore.kt:SURAH_AYAH_COUNTS]` في `[BalaghuWidgetStore.kt:globalNumberToVerseKey]`.
  - يتحقق `[BalaghuWidgetStore.kt:WidgetAyah.fromJson]` من وجود جميع الحقول النصية الستة غير فارغة (`id`, `surah`, `number`, `reference`, `text`, `tweetText`).
  - تفرض `[BalaghuWidgetStore.kt:parseAyahList]` و`[BalaghuWidgetStore.kt:requestSingleAyah]` ألا يتجاوز `tweetText.length` الحد الأقصى `280` حرفًا (`[BalaghuWidgetStore.kt:MAX_POST_LENGTH]`)، وتطبّق الدالتان الداخليتان `normalizeSurahName` و`buildAyah` نفس قواعد تطبيع اسم السورة (حذف التشكيل `ARABIC_MARKS_REGEX` وبادئة `سورة ` وتبديل `'ٱ'` إلى `'ا'` والمسافات إلى `'_'`) وتنسيق التغريدة المطابق لدالة `formatApiAyah` في `src/mobile/services/quranApi.js`.
  - يُقيد المخزن المؤقت `"cached_ayahs_json"` بحد أقصى `24` آية (`[BalaghuWidgetStore.kt:MAX_CACHED_AYAHS]`) دون تكرار `globalNumber`.
  - إذا كانت كل الآيات في المخزن والقائمة الاحتياطية `[BalaghuWidgetStore.kt:FALLBACK_AYAHS]` (10 آيات) منشورة بالفعل، يعود `[BalaghuWidgetStore.kt:getCurrentAyah]` إلى أول آية احتياطية (`1:1`).
- **تحقق القيم الزمنية والألوان**:
  - تُطبع فترات التحديث في `[BalaghuWidgetStore.kt:getUpdateHours]` و`[BalaghuWidgetStore.kt:syncFromAppPayload]` و`[BalaghuWidgetWorker.kt:schedulePeriodic]` إلى القيم `{1, 6, 24}` ساعة فقط، وأي قيمة أخرى تتحول إلى `6`.
  - تُطبع `[BalaghuWidgetStore.kt:WidgetThemeConfig.fromJson]` قيمة `themePreference` إلى `"light"` أو `"dark"` أو `"system"` فقط.
  - تتراجع `[BalaghuWidgetStore.kt:WidgetPalette.fromJson]` و`[BalaghuWidgetStore.kt:WidgetPalette.parseColor]` إلى ألوان `DEFAULT_LIGHT` / `DEFAULT_DARK` عند فقدان الحقل أو عدم صلاحية صيغة HEX.
- **ثوابت الرسم والسياق**:
  - يثبّت `[BalaghuWidgetRenderer.kt:buildRemoteViews]` الحد الأدنى للعرض `110f` dp وللارتفاع `100f` dp، ويُقيّد معامل الكثافة `density` ضمن `[1f, 3f]` مع سقف `scale = min(density, 2.25f)`.
  - يُصغّر `[BalaghuWidgetRenderer.kt:renderAyahBitmap]` حجم الخط بمقدار `1.2f` px حتى يتناسب النص مع `maxHeightPx` أو يصل إلى `10.5f * scale`.
  - يشترط `[BalaghuWidgetModule.kt:context]` توفر `appContext.reactContext` غير فارغ، بينما يضمن `[BalaghuWidgetWorker.kt:doWork]` إرجاع `Result.success()` دائمًا دون `retry` أو `failure`.

## Side Effects

- **الكتابة والحذف في `SharedPreferences`**: تُعدّل دوال `[BalaghuWidgetStore.kt:syncFromAppPayload]` و`[BalaghuWidgetStore.kt:getCurrentAyah]` و`[BalaghuWidgetStore.kt:rotateToNextAyah]` و`[BalaghuWidgetStore.kt:setCurrentAyahAndCache]` و`[BalaghuWidgetStore.kt:appendCachedAyahs]` و`[BalaghuWidgetStore.kt:recordPublishedFromWidget]` مفاتيح ملف `"balaghu_widget_prefs"` عبر `apply()`، بينما تحذف `[BalaghuWidgetStore.kt:consumePendingPublishedJson]` المفتاح `"pending_published_json"` بعد قراءته.
- **طلبات الشبكة (`HTTP GET`)**: تُجري `[BalaghuWidgetStore.kt:requestSingleAyah]` اتصالات `HttpURLConnection` متزامنة إلى `"https://quranapi.pages.dev/api/{surahNo}/{ayahNo}.json"` بمهلة اتصال وقراءة `6000` مللي ثانية لكل محاولة (حتى `5` محاولات في `[BalaghuWidgetStore.kt:fetchFreshAyahFromNetwork]`).
- **جدولة وإلغاء مهام `WorkManager`**: تُسجّل `[BalaghuWidgetWorker.kt:schedulePeriodic]` و`[BalaghuWidgetWorker.kt:enqueueImmediateReplenish]` أعمالًا فريدة في `WorkManager`، وتُلغي `[BalaghuWidgetWorker.kt:cancelPeriodic]` العمل الدوري.
- **تحديث الواجهة والذاكرة الرسومية**: تحمّل `[BalaghuWidgetRenderer.kt:getQuranTypeface]` ملف الخط من `context.assets` وتخزّنه في حقل ساكن `@Volatile` (`[BalaghuWidgetRenderer.kt:cachedQuranTypeface]`)، وتنشئ `Bitmap` بصيغة `ARGB_8888`، وتُرسل التحديثات إلى `AppWidgetManager` عبر `[BalaghuAyahWidgetProvider.kt:updateAllWidgets]`.
- **إطلاق أنشطة خارجية**: تُسجّل `[BalaghuWidgetActionActivity.kt:onCreate]` النشر وتُطلق متصفح/تطبيق X لرابط `https://x.com/intent/tweet?text=...` أو النشاط الرئيسي للتطبيق ثم تغلق نفسها.

## Verification

- Run: `npm test` (يختبر هذا الأمر منطق جسر الويدجت والمزامنة في جانب JavaScript ضمن `tests/widgetSync.test.js`، بينما تُبنى حزمة Kotlin الأصلية لتطبيق أندرويد وتُختبر عبر خدمة البناء السحابية EAS).
