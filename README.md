# بلغوا عني ولو آية — التوثيق المعماري الشامل (`quran-daily-tweet`)

تطبيق موبايل مبني باستخدام **React Native + Expo (SDK 54)** لعرض آيات قرآنية عشوائية جاهزة للنسخ والمشاركة والنشر على منصة **X**، مع نظام تذكيرات يومية قابل للتخصيص، وسجل للمنشورات السابقة، ومحرك سمات وألوان متوافق مع معايير تباين WCAG، وويدجت أصلي للشاشة الرئيسية على نظام **Android**.

> **ملاحظة مرجعية:** حُدّث هذا الملف ليعكس التنفيذ الفعلي في الكود الحالي ويستبدل المراجع القديمة (مثل الاعتماد السابق على `src/mobile/data/ayahs.js` الذي أُزيل لمصلحة الجلب المباشر عبر الشبكة).

---

## System Overview

### نظرة عامة على التطبيق ووظائفه

يهدف تطبيق **«بلغوا عني ولو آية»** إلى تيسير استعراض آيات قرآنية قصيرة (بحيث لا يتجاوز منشورها حد **280 حرفًا** على منصة X) وتجهيزها للمشاركة الفورية دون تكرار ما سبق نشره:

- **عرض آيات يومية من الشبكة**: يجلب التطبيق **3** أو **5** آيات عشوائية (حسب اختيار المستخدم في الإعدادات) من واجهة برمجة التطبيقات `https://quranapi.pages.dev/api/{surah}/{ayah}.json`، مع استبعاد الآيات المنشورة سابقًا والآيات التي ظهرت خلال جلسة التشغيل الحالية.
- **نسخ ومشاركة ونشر على X**:
  - **نسخ**: نسخ النص المنسّق إلى الحافظة (`expo-clipboard`).
  - **مشاركة**: فتح نافذة المشاركة الافتراضية لنظام التشغيل (`Share.share`).
  - **نشر**: حفظ الآية معاملاتيًا في سجل المنشورات الدائم ثم فتح شاشة إنشاء منشور في X عبر الرابط الرسمي `https://x.com/intent/tweet?text=...`، مع التراجع التلقائي عن الحفظ إذا تعذّر فتح X.
- **تذكيرات يومية ذكية**: إشعارات مجدولة محليًا عبر `react-native-notify-kit` (Notifee) تتضمن إجراءات مباشرة من الإشعار (**«نشر»** و**«تغيير الآية»**)، مع مهلة إخفاء تلقائي مدتها **60 ثانية**، وإيقاف مؤقت لبقية اليوم عند النشر من زر الإشعار (مع الاستئناف تلقائيًا في اليوم المحلي التالي، في حين يحدّث النشر داخل التطبيق آية الجدول دون إيقاف بقية اليوم)، ودعم ساعات النشاط ومعدل التكرار (كل `1` أو `2` أو `3` ساعات) وإشعار تجريبي معزول تمامًا عن الحالة الفعلية.
- **سجل المنشورات**: أرشيف محلي يحفظ لقطات الآيات المنشورة وتوقيتها للرجوع إليها أو نسخها أو إعادة فتحها للنشر في X، مع استكمال نصوص الآيات القديمة (التي كانت مخزنة كأرقام فقط) تلقائيًا عند فتح السجل بحد أقصى **20** آية في المرة.
- **تخصيص المظهر والخطوط**: دعم الوضع الفاتح والداكن والتلقائي حسب النظام، و**6** سمات جاهزة بالإضافة إلى منتقي لون مخصّص ثنائي المحور (Hue + Depth) يحافظ على نسبة تباين **>= 4.5:1**، مع التحكم في حجم الخط القرآني (`صغير` / `متوسط` / `كبير`)، وتضمين خط المصحف `AmiriQuran-Regular` وخطوط واجهة `IBMPlexSansArabic` وخط الأيقونات المصغّر `BalaghuIcons`.
- **ويدجت الشاشة الرئيسية (Android فقط)**: ويدجت أصلي بلغة Kotlin (`modules/balaghu-widget`) بثلاثة أحجام متكيفة (`compact` / `medium` / `large`) يتبع سمة التطبيق وألوانه، يتيح تدوير الآية والنشر المباشر على X مع قائمة انتظار لمزامنة الآيات المنشورة من الويدجت عند عودة التطبيق، وتحديث دوري عبر `WorkManager` (كل `1` أو `6` أو `24` ساعة). ويتوفر نوع ثانٍ **«آية مزخرفة»** بإطار زخرفي ونجوم ثمانية وخرطوشة لاسم السورة، يشارك الويدجت الأولى الآية نفسها والسمة وأزرار التحديث والنشر.

### تنسيق النص وبنية كائن الآية

يُنشأ نص التغريدة (`tweetText`) في كلٍّ من [`quranApi.js`](./src/mobile/services/quranApi.js) و[`BalaghuWidgetStore.kt`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetStore.kt) بنفس قواعد تطبيع اسم السورة (إزالة التشكيل وبادئة `سورة ` وتبديل `ٱ` إلى `ا` والمسافات إلى `_`) وفق القالب التالي:

```text
يقول النبي ﷺ : «بلغوا عني ولو آية»

﴿ نص الآية ۝رقم الآية﴾

#بلغوا_عنّي_ولو_آية
#سورة_اسم_السورة
```

وتحوِّل الدالة `formatApiAyah` استجابة الخادم (`{ surahNo, ayahNo, surahNameArabic, arabic1 }`) إلى كائن الآية الموحد ذي الحقول السبعة القياسية + `tweetLength` (مثال لآية الكرسي `2:255`):

```json
{
  "id": "2:255",
  "globalNumber": 262,
  "surah": "البقرة",
  "number": "٢٥٥",
  "reference": "آية ٢٥٥",
  "text": "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ...",
  "tweetText": "يقول النبي ﷺ : «بلغوا عني ولو آية»\n\n﴿ ... ۝٢٥٥﴾\n\n#بلغوا_عنّي_ولو_آية\n#سورة_البقرة",
  "tweetLength": 240
}
```

---

## Architecture & System Design

يتبع التطبيق معمارية معزولة الطبقات تفصل بين واجهة العرض (React Native)، وإدارة الحالة والمنطق النقي القابل للاختبار عبر `node --test` (باستخدام مصانع حقن التبعيات `create*Store` و`createReminderController` و`createWidgetSyncService`)، والتخزين المحلي، والتكاملات الأصلية في Android.

```mermaid
flowchart TD
    Boot["نقطتا الدخول (index.js و App.js)"] --> BgHandler["معالج إشعارات الخلفية (registerBackgroundHandler.js)"]
    Boot --> Fonts["تحميل الخطوط (loadFonts.js / loadFonts.web.js)"]
    Boot --> Home["الشاشة الرئيسية (HomeScreen.js)"]

    Home --> Settings["شاشة الإعدادات والأرشيف (SettingsScreen.js)"]
    Home --> Components["مكونات الواجهة (AyahCard, Snackbar, AppIcon)"]
    Settings --> Customizer["منتقي الألوان (ColorCustomizer.js)"]
    Settings --> HistoryView["عارض المنشورات (PublishedHistoryView.js)"]

    Home --> QuranAPI["عميل API القرآني (quranApi.js)"]
    HistoryView --> QuranAPI
    Home --> PublishTx["معاملة النشر (publishAyah.js)"]
    Home --> Reminders["وحدة التذكيرات (dailyAyahReminders.js)"]
    BgHandler --> Reminders
    Settings --> Reminders
    Reminders --> PublishTx

    PublishTx --> XIntent["منصة X عبر Web Intent (openXCompose.js)"]
    PublishTx --> AsyncStore["مخازن AsyncStorage في src/mobile/storage/"]
    Home --> AsyncStore
    Reminders --> AsyncStore
    Reminders --> Notifee["نظام الإشعارات (react-native-notify-kit)"]

    Home --> WidgetSync["خدمة مزامنة الويدجت (widgetSync.js)"]
    WidgetSync --> NativeBridge["جسر Expo المحلي (modules/balaghu-widget/index.js)"]
    NativeBridge --> KotlinModule["وحدة Kotlin الأصلية (BalaghuWidgetModule.kt)"]
    KotlinModule --> WidgetStore["مخزن SharedPreferences في BalaghuWidgetStore.kt"]
    WidgetStore --> WidgetUI["رسم الويدجت وعامل WorkManager"]
    WidgetStore --> QuranAPIRemote["HTTPS: quranapi.pages.dev/api"]
    QuranAPI --> QuranAPIRemote
```

### مبدأ التصميم الأساسي: فصل المنطق عن بيئة التشغيل

- **الطبقة النقية والمصانع القابلة للاختبار**: لا تعتمد وحدات المنطق الأساسي (`quranApi.js`، `publishAyah.js`، `createWidgetSync.js`، `reminderPlanner.js`، `createReminderController.js`، `create*Store.js`، `colors.js`، `arabicFormat.js`) على استيرادات أصلية مغلقة؛ بل تستقبل التبعيات (`storage`، `fetchImpl`، `notifee`، `bridge`، `openCompose`) عبر المعاملات، ما يسمح بتشغيل **61** اختبار وحدة وتكامل مباشرةً تحت `node --test` دون محاكي هاتف.
- **طبقة الربط (Singletons)**: توفّر الملفات المختصرة (`appSettings.js`، `publishedAyahs.js`، `publishedHistory.js`، `reminderState.js`، `dailyAyahReminders.js`، `widgetSync.js`) النسخ الجاهزة المربوطة بـ `AsyncStorage` و`react-native-notify-kit` وجسر `BalaghuWidget`.
- **توجيه RTL صريح**: يعطّل [`App.js`](./App.js) قلب الاتجاه التلقائي للنظام (`I18nManager.allowRTL(false)`، `forceRTL(false)`، `swapLeftAndRightInRTL(false)`) لضمان ثبات ترتيب الصفوف في React Native (`flexDirection: 'row'` الصريح مع `textAlign: 'right'` و`writingDirection: 'rtl'` للنصوص). أما ويدجت Android الأصلي فيعمل خارج محرك React Native ويثبّت اتجاهه عبر فرض `android:layoutDirection="ltr"` في ملفات تخطيط XML (`modules/balaghu-widget/android/src/main/res/layout/*.xml`) واستخدام `TextDirectionHeuristics.RTL` في [`BalaghuWidgetRenderer.kt`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetRenderer.kt).

---

## Local Interface & Invariants

### هيكل المشروع ومسؤوليات الملفات الجذرية والمخفية

يحتوي جذر المستودع على نقاط الدخول البرمجية وملفات الإعداد والملفات المخفية التالية:

| الملف / المجلد | النوع | المسؤولية والربط ببقية التطبيق |
|---|---|---|
| [`index.js`](./index.js) | نقطة دخول JS | يسجّل معالج إشعارات الخلفية عبر [`registerBackgroundNotificationHandler`](./src/mobile/notifications/registerBackgroundHandler.js) قبل استدعاء `registerRootComponent(App)` لضمان التقاط نقرات إشعارات Android/iOS عند الإغلاق البارد. |
| [`App.js`](./App.js) | مكوّن الجذر | يثبّت تعطيل RTL التلقائي عبر `I18nManager`، وينتظر جاهزية الخطوط من [`useAppFonts`](./src/mobile/theme/loadFonts.js) (حيث يعيد على Android/iOS القيمة `true` متزامنًا لأن الخطوط مضمّنة عبر `expo-font`، بينما يعرض مؤشر التحميل بلون `#1F7A5C` على خلفية `#FAFAF7` على الويب أثناء التحميل غير المتزامن عبر [`loadFonts.web.js`](./src/mobile/theme/loadFonts.web.js))، ثم يغلف [`HomeScreen`](./src/mobile/screens/HomeScreen.js) داخل `<SafeAreaProvider>`. |
| [`package.json`](./package.json) | بيان الحزمة | يعرّف المشروع `"quran-daily-tweet"` (`"type": "module"`، `"main": "index.js"`، `node >= 18.0.0`) والسكربتات (`start: expo start`، `android: expo run:android`، `ios: expo run:ios`، `web: expo start --web`، `test: node --test`) والاعتماديات العشر المباشرة. |
| [`package-lock.json`](./package-lock.json) | قفل الاعتماديات | يثبّت شجرة الحزم الدقيقة (بما فيها الحزم الانتقالية مثل `@expo/vector-icons@15.1.1` و`expo-modules-core@3.0.30` و`expo-modules-autolinking@3.0.26`). |
| [`app.json`](./app.json) | إعدادات Expo | يعرّف هوية التطبيق (`name: "بلغوا عني ولو آية"`، `slug: "quran-daily-tweet"`، `version: "1.0.0"`، `scheme: "qurandaily"`، `package`/`bundleIdentifier`: `"com.qurandaily.tweet"`، `orientation: "portrait"`، `userInterfaceStyle: "automatic"`)، وصور الأيقونة وشاشة البداية، والأذونات المحجوبة، وسلسلة إضافات البناء (`expo-font`، `expo-build-properties`، `react-native-notify-kit`، `./plugins/withBalaghuOptimization.cjs`)، ومعرف مشروع EAS (`extra.eas.projectId` و`owner: "sultanalhabsi"`). |
| [`eas.json`](./eas.json) | إعدادات EAS Build/Submit | يضبط `cli.version >= 16.0.0` و`appVersionSource: "remote"`، وملفي البناء `preview` (توزيع داخلي بصيغة `apk`) و`production` (`autoIncrement: true`)، وإعداد النشر `submit.production`. |
| [`.easignore`](./.easignore) | استبعادات الرفع إلى EAS | يستبعد عند الرفع إلى خوادم EAS Build كلًا من `node_modules` و`.expo` و`.expo-shared` و`.expo-check` و`/android` و`/ios` و`web-build` و`dist` وملفات السجلات و`.env` و`.env.*` (باستثناء `!.env.example`) وملفات التغطية؛ مما يضمن توليد مجلد `android/` سحابيًا ونظيفًا أثناء البناء عبر EAS. |
| [`.gitignore`](./.gitignore) | استبعادات Git | يستبعد `node_modules/` و`.env` و`.env.*` و`.expo/` و`web-build/` و`dist/` وملفات السجلات والاختبارات المؤقتة (ملاحظة: مجلد `android/` ليس مدرجًا في `.gitignore` الجذري، بل يملك `.gitignore` داخليًا وهو غير متتبع حاليًا في Git). |
| `.env` | متغيرات بيئة محلية (مخفي) | ملف محلي مستبعد من Git و`.easignore`. يعرّف 4 مفاتيح مخصصة نظريًا لواجهة X API (`X_API_KEY`، `X_API_SECRET`، `X_ACCESS_TOKEN`، `X_ACCESS_TOKEN_SECRET`)، لكن **التحقق من الكود يثبت عدم وجود أي مرجع لها** في الشيفرة المصدرية أو الإضافات أو البناء؛ إذ يعتمد التطبيق فعليًا على X Web Intent فقط. *(لا تُطبع القيم الفعلية في التوثيق حمايةً للأسرار).* |
| [`.vscode/`](./.vscode/README.md) | إعدادات المحرر (مخفي) | يحتوي `settings.json` لتفعيل التحديث التفاعلي لبناء Java وإخفاء تنبيهات Postman عند اكتشاف `.env`. |
| `.expo/` | حالة تشغيل Expo المحلية (مخفي) | مجلد مولّد محليًا عند تشغيل `expo start` / `expo export` (مستبعد في `.gitignore` و`.easignore`)، يضم `devices.json` وسجلات `dev/logs/` وذاكرة `web/cache/` و`README.md` التعريفي من Expo. |

### قيود وثوابت الملفات الجذرية (`Local Invariants`)

- يشترط [`index.js`](./index.js) استدعاء `registerBackgroundNotificationHandler()` في النطاق الأعلى **قبل** `registerRootComponent(App)` حتى تتسجل استجابة أحداث Notifee عندما يوقظ النظام التطبيق في الخلفية دون واجهة.
- يشترط [`App.js`](./App.js) تعطيل RTL التلقائي قبل أول تصيير للواجهة، وعدم تركيب `<HomeScreen />` إلا بعد تحقق `useAppFonts()`.
- يلتزم [`app.json`](./app.json) بتسجيل الخطوط الخمسة الدقيقة في `expo-font` وأيقونة `notification_ayah` في `react-native-notify-kit`، وتنفيذ [`withBalaghuOptimization.cjs`](./plugins/withBalaghuOptimization.cjs) كآخر إضافة في مصفوفة `plugins`.

---

## Subdirectories & System Boundaries

يربط هذا المخطط الرئيسي جميع مجلدات المشروع بملفات العقود (`README.md`) الخاصة بها وفق **نموذج الفيل والسمكة الذهبية (Elephant-Goldfish Model - EGM)**؛ وهو إطار توثيق هرمي يفصل بين **المخططات البنيوية عالية المستوى (*Hay*)** في المجلدات الأب والجذر، و**عقود الحزم الورقية (*Peanuts*)** في المجلدات التنفيذية التي تحصر الواجهات (`Interface`) والثوابت (`Invariants`) والآثار الجانبية (`Side Effects`):

| المجلد | العقد المرجعي | الدور والمسؤولية |
|---|---|---|
| `src/` | [`./src/README.md`](./src/README.md) | جذر الشيفرة المصدرية لتطبيق React Native / Expo؛ يحيل إلى [`./src/mobile/README.md`](./src/mobile/README.md). |
| `src/mobile/` | [`./src/mobile/README.md`](./src/mobile/README.md) | بنية تطبيق الموبايل الكاملة، وتنقسم إلى: [`screens`](./src/mobile/screens/README.md)، [`components`](./src/mobile/components/README.md)، [`notifications`](./src/mobile/notifications/README.md)، [`services`](./src/mobile/services/README.md)، [`storage`](./src/mobile/storage/README.md)، [`theme`](./src/mobile/theme/README.md)، [`utils`](./src/mobile/utils/README.md)، و[`data`](./src/mobile/data/README.md) (فارغ حاليًا بعد الترحيل إلى الشبكة). |
| `modules/` | [`./modules/README.md`](./modules/README.md) | حاوية وحدات Expo الأصلية المحلية؛ تضم [`./modules/balaghu-widget/README.md`](./modules/balaghu-widget/README.md) المسؤولة عن ويدجت الشاشة الرئيسية على أندرويد ([`android`](./modules/balaghu-widget/android/README.md) ← [`src`](./modules/balaghu-widget/android/src/README.md) ← [`main`](./modules/balaghu-widget/android/src/main/README.md) ← [`java`](./modules/balaghu-widget/android/src/main/java/README.md) ← [`com`](./modules/balaghu-widget/android/src/main/java/com/README.md) ← [`qurandaily`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/README.md) ← [`widget`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/README.md)). |
| `plugins/` | [`./plugins/README.md`](./plugins/README.md) | إضافة التهيئة المخصصة [`withBalaghuOptimization.cjs`](./plugins/withBalaghuOptimization.cjs) لتقليص الحزمة، وتحديد اللغات `["ar", "en"]`، وحماية موارد الإشعارات والويدجت عبر `keep.xml`. |
| `scripts/` | [`./scripts/README.md`](./scripts/README.md) | سكربت بايثون [`generate_icon_font.py`](./scripts/generate_icon_font.py) لتوليد خط الأيقونات المصغّر `BalaghuIcons.ttf` (`28` محرفًا). |
| `tests/` | [`./tests/README.md`](./tests/README.md) | حزمة الاختبارات الآلية (`node --test`) المكوّنة من **12** ملف اختبار تغطي **61** حالة اختبارية عبر محاكيات حتمية في الذاكرة. |
| `assets/` | [`./assets/README.md`](./assets/README.md) | الأصول الثابتة للتطبيق: الخطوط الخمسة في [`./assets/fonts/README.md`](./assets/fonts/README.md) والصور الأربع في [`./assets/images/README.md`](./assets/images/README.md). |
| `docs/` | [`./docs/README.md`](./docs/README.md) | أرشيف الوثائق التاريخية تحت [`./docs/superpowers/README.md`](./docs/superpowers/README.md) ([`plans`](./docs/superpowers/plans/README.md) و[`specs`](./docs/superpowers/specs/README.md)) الخاصة بمرحلة أغسطس 2026. |
| `android/` | [`./android/README.md`](./android/README.md) | مشروع Android المولّد عبر `expo prebuild` (ومستبعد في `.easignore` لأن البناء الرسمي يعتمد على EAS Build). مُوثّق بالكامل داخل `android/README.md` وحده دون إنشاء ملفات `README.md` داخل مجلداته الفرعية حمايةً لبناء AAPT2 وعدم تضمين ملفات نصية داخل APK. |
| `.vscode/` | [`./.vscode/README.md`](./.vscode/README.md) | إعدادات محرر VS Code المحلية (`settings.json`). |

---

## تدفق البيانات (Data Flow)

### 1. بدء التشغيل وتحميل الآيات (`Bootstrap & Fetch`)
1. يستدعي `index.js` الدالة `registerBackgroundNotificationHandler()` ثم يشغّل `App`.
2. يثبّت `App` إعدادات `I18nManager` ويتحقق من `useAppFonts()` ثم يعرض `HomeScreen`.
3. عند تركيب `HomeScreen`:
   - يقرأ التفضيلات من [`appSettings.load()`](./src/mobile/storage/appSettings.js) (ويزامن السمة الأولية مع الويدجت)، ثم يستدعي `loadAyahs({ count: initialCount })`.
   - يقرأ [`publishedAyahs.load()`](./src/mobile/storage/publishedAyahs.js) مرة واحدة لملء `publishedNumbers`، ويدمجها مع `seenNumbers` لتكوين قائمة الاستبعاد.
   - يطلب [`fetchRandomAyahs`](./src/mobile/services/quranApi.js) حتى **4** دفعات × **6** طلبات متوازية من `quranapi.pages.dev` بمهلة **8000ms** للطلب، رافضًا أي منشور يتجاوز **280** حرفًا.
   - عند النجاح، يضيف الأرقام المعروضة إلى `seenNumbers`، ويحدّث الحالة، ويدفع اللقطات إلى [`dailyAyahReminders.syncAppAyahs(nextAyahs)`](./src/mobile/notifications/dailyAyahReminders.js)، وإلى [`widgetSync.sync(...)`](./src/mobile/services/widgetSync.js).
   - بالتوازي عند الإقلاع وعند عودة `AppState` إلى `'active'`، يشغّل `HomeScreen` الدالة `reconcileWidgetAndStore()` التي تستدعي `widgetSync.consumePendingPublished()` لاستيراد أي آيات نُشرت من الويدجت إلى `publishedAyahs` و`publishedHistory`، ثم تستدعي `dailyAyahReminders.onInAppAyahPublished()` لتدوير آية التذكير المجدولة (دون إيقاف تذكيرات اليوم). *(ملاحظة: لأن `reconcileWidgetAndStore()` و`loadAyahs()` يبدآن بالتوازي عند التركيب الأول، تظل نافذة سباق لحظية نادرة إذا فُتح التطبيق فور النشر من الويدجت قبل حفظ القائمة في `AsyncStorage`؛ كما لا تُفرغ مجموعة `seenNumbers` إلا عند إعادة تشغيل التطبيق).*

### 2. السحب للتحديث وتغيير عدد الآيات
- **Pull-to-Refresh**: ينفّذ `refreshAyahs` إعادة جلب مع استبعاد `publishedNumbers` و`seenNumbers` لمنع تكرار الآيات في الجلسة (ويحرس `requestId` من تداخل الاستجابات المتأخرة).
- **تغيير `homeAyahCount` (`3` ↔ `5`)**: إذا قلّ العدد تقص `HomeScreen` القائمة المعروضة محليًا وتستدعي `syncAppAyahs`، وإذا زاد العدد تعيد جلب القائمة بالعدد الجديد. (كما تستدعي `HomeScreen` الدالة `dailyAyahReminders.onInAppAyahPublished()` عند تغيير إعدادات المظهر لتحديث لون التمييز في الإشعار المجدول عبر `syncScheduleInternal`).

### 3. النشر المعاملاتي على منصة X
- **من التطبيق ([`AyahCard`](./src/mobile/components/AyahCard.js) → [`HomeScreen.postAyah`](./src/mobile/screens/HomeScreen.js))**:
  1. يستدعي [`publishAyah`](./src/mobile/services/publishAyah.js) أولًا `publishedAyahs.add(ayah.globalNumber)`.
  2. يضيف اللقطة مع الطابع الزمني في مقدمة [`publishedHistory.upsert(ayah)`](./src/mobile/storage/publishedHistory.js).
  3. يفتح واجهة X عبر [`openXCompose(ayah.tweetText)`](./src/mobile/utils/openXCompose.js).
  4. **التراجع عند الفشل**: إذا فشل فتح X أو `upsert`، تُحذف الآية من `publishedAyahs` ومن `publishedHistory` ولا تُعدّ منشورة.
  5. **بعد النجاح**: تتعطل أيقونة النشر في البطاقة الحالية، ويُحدَّث الويدجت عبر `syncWidgetSnapshot()`، وتستدعى `dailyAyahReminders.onInAppAyahPublished()` التي تشغّل `syncScheduleInternal` لاختيار آية غير منشورة للجدول القادم (دون تفعيل `pauseForDate`).
- **من الإشعار ([`createReminderController`](./src/mobile/notifications/createReminderController.js))**:
  - **إجراء «نشر» (`ACTION_PUBLISH_ID`)**: ينتظر عودة التطبيق للواجهة (`waitForForeground` بمهلة أقصاها **2500ms**)، ثم ينفّذ `publishAyah`، وعند النجاح يلغي جميع التنبيهات المجدولة لليوم، ويسجّل `pauseForDate(todayKey, tomorrowTimestamp, tomorrowAyah)` لإيقاف تذكيرات بقية اليوم، ويجدول تنبيه الغد، ويبث إشعارًا داخليًا لمستمعي `onPublishedAyah` (مما يحدّث `HomeScreen` مباشرةً).
  - **إجراء «تغيير الآية» (`ACTION_CHANGE_AYAH_ID`)**: يدير آية بديلة من `availableAyahs` عبر `selectAlternativeAyah`، ويعرض إشعارًا محدثًا بالمعرّف `ACTIVE_DISPLAYED_ID` بمهلة **60 ثانية** ويحدّث `activeAyahGlobalNumber` دون إلغاء الجدول الدوري.
  - **التوصيل والإزالة والضغط (`DELIVERED` / `DISMISSED` / `PRESS`)**: عند `DELIVERED` يُحدَّث `activeAyahGlobalNumber` ويُعاد ضبط أفق `slot-horizon` عند اللزوم؛ وعند `DISMISSED` يُلغى مؤقّت iOS؛ أما النقر على جسم الإشعار (`PRESS`) فيُرجع `{ handled: false }` ويفتح التطبيق تلقائيًا عبر `launchActivity: 'default'`. وإذا نُشرت كل آيات `availableAyahs` قبل إعادة فتح التطبيق، تسقط `selectInitialReminderAyah` إلى أول آية متاحة فيها (`valid[0]`) دون توقف الجدولة.

### 4. مزامنة ويدجت Android ثنائية الاتجاه
- **من التطبيق → الويدجت**: يبني [`buildWidgetSyncPayload`](./src/mobile/services/createWidgetSync.js) حزمة JSON تحتوي الآيات الصالحة (`<= 280` حرفًا)، وأرقام المنشورات، و`widgetUpdateHours`، ولوحتي `light` و`dark` (10 ألوان لكل منهما)، ويرسلها إلى [`BalaghuWidgetModule.syncStateAsync`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetModule.kt) لحفظها في `SharedPreferences` وتحديث الويدجت وجدولة `BalaghuWidgetWorker`.
- **من الويدجت → التطبيق**: عند ضغط زر النشر في الويدجت، يسجّل [`BalaghuWidgetActionActivity`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetActionActivity.kt) الآية **بصورة غير معاملاتية** في `published_numbers_json` و`pending_published_json`، ويُبدّل آية الويدجت فورًا، ويفتح X Web Intent (أو التطبيق الرئيسي احتياطيًا دون تراجع إذا تعذّر فتح X)؛ وعند فتح التطبيق لاحقًا، تستهلك `widgetSync.consumePendingPublished()` تلك القائمة وتفرغها وتُدمجها في `publishedAyahs` و`publishedHistory`.

---

## قاعدة البيانات والعلاقات بينها

لا يستخدم التطبيق قاعدة بيانات علائقية (SQLite / Realm / خادم خلفي)، بل يعتمد على **طبقتي تخزين مفتاح-قيمة محليتين** بصيغة JSON:

### أولًا: مخازن التطبيق (`AsyncStorage`) في [`src/mobile/storage/`](./src/mobile/storage/README.md)

| المفتاح في `AsyncStorage` | الملف المسؤول | البنية المخزنة والقيم المحددة | العلاقة والاستخدام |
|---|---|---|---|
| `@balaghu/app-settings-v1` | [`createAppSettingsStore.js`](./src/mobile/storage/createAppSettingsStore.js) و[`appSettings.js`](./src/mobile/storage/appSettings.js) | كائن من 11 حقلًا: `themePreference` (`system`\|`light`\|`dark`)، `themePreset` (`pine`\|`indigo`\|`amber`\|`burgundy`\|`plum`\|`slate`\|`custom`)، `customAccentColor` (`#1F7A5C`)، `ayahFontSize` (`small`\|`medium`\|`large`)، `homeAyahCount` (`3`\|`5`)، `remindersEnabled` (`true`)، `reminderIntervalHours` (`1`\|`2`\|`3`)، `activeHoursEnabled` (`false`)، `activeStartHour` (`8`)، `activeEndHour` (`22`)، `widgetUpdateHours` (`1`\|`6`\|`24`). | يضبط عرض [`HomeScreen`](./src/mobile/screens/HomeScreen.js)، ولوحة الألوان في [`colors.js`](./src/mobile/theme/colors.js)، ومنطق جدولة [`createReminderController`](./src/mobile/notifications/createReminderController.js)، ودورية تحديث [`widgetSync`](./src/mobile/services/widgetSync.js). |
| `@balaghu/published-ayah-numbers-v1` | [`createPublishedAyahsStore.js`](./src/mobile/storage/createPublishedAyahsStore.js) و[`publishedAyahs.js`](./src/mobile/storage/publishedAyahs.js) | مصفوفة أعداد صحيحة فريدة ضمن `1..6236`. | المصدر المرجعي لمنع تكرار الآيات عند الجلب في `HomeScreen` واختيار آية التذكير في `reminderPlanner.js` ومزامنة المنشورات مع الويدجت. |
| `@balaghu/published-ayah-history-v1` | [`createPublishedHistoryStore.js`](./src/mobile/storage/createPublishedHistoryStore.js) و[`publishedHistory.js`](./src/mobile/storage/publishedHistory.js) | مصفوفة كائنات بترتيب الأحدث أولًا؛ كل عنصر يضم 7 حقول الآية القياسية (`id`, `globalNumber`, `surah`, `number`, `reference`, `text`, `tweetText`) + `publishedAt` (ISO أو `null`). | يُقرأ في [`PublishedHistoryView`](./src/mobile/components/PublishedHistoryView.js) ويُستكمل للأرقام التراثية عبر `mergeMissing`؛ يرتبط معرف `globalNumber` منطقيًا بقائمة الأرقام المنشورة دون مفتاح أجنبي صلْب. |
| `@balaghu/daily-reminder-state-v1` | [`createReminderStateStore.js`](./src/mobile/storage/createReminderStateStore.js) و[`reminderState.js`](./src/mobile/storage/reminderState.js) | كائن من 4 حقول: `pausedDate` (`YYYY-MM-DD` أو `null`)، `availableAyahs` (مصفوفة لقطات الآيات الـ 7-حقول)، `activeAyahGlobalNumber` (`1..6236` أو `null`)، `nextTriggerAt` (طابع زمني بالمللي ثانية أو `null`). | يدير حالة التذكير اليومي واستمرارية الإيقاف المؤقت بعد النشر عبر إعادة تشغيل التطبيق وإعادة تشغيل الجهاز. |

### ثانيًا: تخزين الويدجت الأصلي (`SharedPreferences`) في [`BalaghuWidgetStore.kt`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetStore.kt)

يستخدم ملف `"balaghu_widget_prefs"` (`MODE_PRIVATE` محميًا بقفل `STORE_LOCK`) والمفاتيح الستة التالية:
- `"cached_ayahs_json"`: قائمة مخبأة من الآيات الصالحة بحد أقصى **24** آية (`MAX_CACHED_AYAHS`)، مع قائمة احتياطية مدمجة (`FALLBACK_AYAHS` تضم **10** آيات) عند فراغ المخزن أو انقطاع الشبكة.
- `"published_numbers_json"`: مصفوفة أرقام الآيات المنشورة (`1..6236`) لاستبعادها من العرض في الويدجت.
- `"current_ayah_json"`: لقطة الآية المعروضة حاليًا على الويدجت.
- `"pending_published_json"`: طابور الآيات التي نُشرت من زر الويدجت وبانتظار استهلاكها ودمجها في `AsyncStorage` عند فتح التطبيق.
- `"theme_config_json"`: إعداد السمة (`themePreference` + لوحتي `light` و`dark`).
- `"widget_update_hours"`: فترة التحديث الدورية (`1` أو `6` أو `24`؛ الافتراضي `6`).

---

## APIs والتكاملات الخارجية

1. **واجهة القرآن الكريم (`quranapi.pages.dev`)** — دون مفتاح مصادقة:
   - **نقطة النهاية**: `GET https://quranapi.pages.dev/api/{surahNumber}/{ayahNumber}.json`
   - **المستدعون**: [`quranApi.js`](./src/mobile/services/quranApi.js) (مهلة `8000ms` لكل طلب عبر `AbortController`) و[`BalaghuWidgetStore.kt`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetStore.kt) (مهلة اتصال وقراءة `6000ms` via `HttpURLConnection` حتى `5` محاولات).
   - **الحقول المستهلكة والتحقق**: تتحقق الشيفرة من تطابق `surahNo` و`ayahNo` مع المطلوب، ووجود `arabic1` و`surahNameArabic` غير فارغين، وطول `tweetText <= 280`. ولا توجد آيات احتياطية محلية في الشاشة الرئيسية عند فشل الشبكة (`AyahFetchError`).
2. **منصة X عبر Web Intent**:
   - **الرابط**: `https://x.com/intent/tweet?text=<URL-encoded tweetText>`
   - **المستدعون**: [`openXCompose.js`](./src/mobile/utils/openXCompose.js) عبر `Linking.openURL`، و[`BalaghuWidgetActionActivity.kt`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetActionActivity.kt) عبر `Intent.ACTION_VIEW` (بمساندة `<queries>` في `AndroidManifest.xml`).
   - **تنبيه مهم حول `.env`**: يحتوي ملف `.env` المحلي على مفاتيح `X_API_KEY` و`X_API_SECRET` و`X_ACCESS_TOKEN` و`X_ACCESS_TOKEN_SECRET`، إلا أن الكود الفعلي **لا يستدعي X API أو OAuth** ولا يقرأ أي متغيرات من `process.env`.
3. **نظام الإشعارات المحلية (`react-native-notify-kit` / Notifee)**:
   - **Android & iOS**: قناة Android `'balaghu-daily-ayah'` بأهمية `HIGH`، وأيقونة صغيرة `notification_ayah`، ومؤقت انتهاء `timeoutAfter: 60000ms`؛ وفئة iOS `'BALAGHU_AYAH_REMINDER'` مع إجرائي `'publish'` (أمامي) و`'change-ayah'` (خلفي) ومؤقّت بديل في JS لإلغاء الإشعار بعد 60 ثانية.
   - **منصة الويب (`Web`)**: تضم الحزمة وحدة ويب مدمجة (`NotifeeNativeModule.web.ts` / `NotifeeApiModule.ts`) تُرجع كائنًا فارغًا للوحدة الأصلية وحالة `NOT_DETERMINED` ومصفوفات فارغة للاستعلامات؛ لذا يعمل تسجيل `registerBackgroundNotificationHandler()` في `index.js` وتهيئة `dailyAyahReminders.initialize()` في `HomeScreen.js` بأمان دون أخطاء مع تعطّل الإشعارات فعليًا (`{ scheduled: false, reason: 'permission-denied' }`).
4. **خدمات النظام الأصلية**:
   - الحافظة (`expo-clipboard`: `Clipboard.setStringAsync`)، نافذة المشاركة (`react-native`: `Share.share`)، و`WorkManager` على Android لجدولة تحديث الويدجت بالخلفية.

---

## المصادقة والصلاحيات

- **مصادقة المستخدمين (Authentication / Authorization Roles)**: **لا يوجد** في التطبيق نظام تسجيل دخول أو حسابات مستخدمين أو رموز جلسة (JWT/OAuth) أو أدوار صلاحيات؛ فجميع البيانات محلية على الجهاز وواجهة الآيات عامة مفتوحة.
- **صلاحيات نظام التشغيل (OS Permissions)**:
  - **Android ([`AndroidManifest.xml`](./android/app/src/main/AndroidManifest.xml)، [`app.json`](./app.json)، وبيان `react-native-notify-kit`)**:
    - المصرّح بها في تصريح التطبيق الأساسي: `android.permission.INTERNET` و`android.permission.VIBRATE`.
    - المدمجة تلقائيًا عند البناء من تصريح مكتبة `react-native-notify-kit` (ومن مكتبات AndroidX مثل `WorkManager`): `POST_NOTIFICATIONS`، `SCHEDULE_EXACT_ALARM`، `RECEIVE_BOOT_COMPLETED`، `WAKE_LOCK`، `ACCESS_NETWORK_STATE`، `FOREGROUND_SERVICE`، و`ACCESS_NOTIFICATION_POLICY` (مع فحص صلاحية الإشعارات وإذن المنبّهات الدقيقة `exactAlarmEnabled` وحالة حجب القناة في [`getDiagnostics`](./src/mobile/notifications/createReminderController.js)).
    - المحجوبة في الإنتاج (`blockedPermissions`): `READ_EXTERNAL_STORAGE`، `WRITE_EXTERNAL_STORAGE`، و`SYSTEM_ALERT_WINDOW` (تُضاف `SYSTEM_ALERT_WINDOW` و`usesCleartextTraffic="true"` في نسخ `debug`/`debugOptimized` فقط).
    - نشاط الويدجت [`BalaghuWidgetActionActivity`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetActionActivity.kt) مضبوط على `android:exported="false"` لمنع تشغيله من تطبيقات خارجية، بينما مستقبل البث [`BalaghuAyahWidgetProvider`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuAyahWidgetProvider.kt) مضبوط على `android:exported="true"` لاستقبال بث `APPWIDGET_UPDATE` من مشغل الشاشة الرئيسية في النظام.
  - **iOS (دعم برمجي مُعدّ دون مجلد `ios/` محلي)**: يدعم الكود طلب إذن الإشعارات المحلي عبر `notifee.requestPermission()` وتصنيف `BALAGHU_AYAH_REMINDER` ومعرف الحزمة `com.qurandaily.tweet` في `app.json`؛ مع ملاحظة عدم وجود مجلد `ios/` مُولّد حاليًا في المستودع (وملف `.easignore` يستبعد `/ios` ليُولد عند الحاجة عبر `expo prebuild` أو EAS).

---

## آلية عمل الميزات الرئيسية

1. **الشاشة الرئيسية وتبديل عدد الآيات**: تدير [`HomeScreen.js`](./src/mobile/screens/HomeScreen.js) حالات التحميل الأولي، والخطأ مع إعادة المحاولة، وقائمة البطاقات (`3` أو `5`)، وسحب الشاشة للأسفل للتحديث، وإظهار التنبيهات في [`Snackbar.js`](./src/mobile/components/Snackbar.js).
2. **معاينة وتخصيص الألوان**: تحتفظ [`SettingsScreen.js`](./src/mobile/screens/SettingsScreen.js) بتغييرات السمة (`themePreference`, `themePreset`, `customAccentColor`) في حالة مسودة (`draftAppearance`) تعرض معاينة فورية (بما فيها `StatusBar`) مع شريط سفلي لتأكيد التغيير أو إلغائه قبل الحفظ؛ كما يضبط [`colors.js`](./src/mobile/theme/colors.js) أي لون مخصّص تلقائيًا لتحقيق تباين `>= 4.5:1` في الوضعين الفاتح والداكن.
3. **نظام التذكيرات اليومية**:
   - عند الفاصل الزمني `1` ساعة دون ساعات نشاط مقيّدة، يجدول [`computeSchedulePlan`](./src/mobile/notifications/reminderPlanner.js) منبّهًا متكررًا (`HOURLY_TRIGGER_ID`).
   - عند اختيار فاصل `2` أو `3` ساعات أو تفعيل نافذة الساعات النشطة (بما في ذلك النوافذ الليلية العابرة لمنتصف الليل مثل `20 -> 4`)، يتحول إلى نمط `'slot-horizon'` لجدولة حتى **32** إشعارًا قادمًا، ويعيد التعبئة عند الهبوط دون **16** أو عند توصيل الإشعار.
   - الإشعار التجريبي يحمل المعرّف `balaghu-test-reminder` والنوع `'test-ayah-reminder'`، ويستخدم [`FALLBACK_TEST_AYAH`](./src/mobile/notifications/reminderPlanner.js) عند عدم وجود آيات متاحة، ولا يعدّل السجل ولا يوقف تذكيرات اليوم.
4. **سجل المنشورات واستكمال الأرشيف**: يعرض [`PublishedHistoryView.js`](./src/mobile/components/PublishedHistoryView.js) السجلات المحفوظة بترتيب الأحدث أولًا، وإذا وجد أرقامًا في `publishedNumbers` بلا نص محفوظ في `publishedHistory`، يعرض بطاقات مؤقتة ويستكمل حتى **20** آية تلقائيًا عبر `fetchAyahByGlobalNumber` ويحفظها عبر `historyStore.mergeMissing`.
5. **ويدجت أندرويد المتكيف**: يختار [`BalaghuWidgetRenderer.kt`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetRenderer.kt) التخطيط المناسب (`COMPACT`، `MEDIUM`، `LARGE`) بناءً على `OPTION_APPWIDGET_SIZES` في Android 12+ أو أبعاد `MIN_WIDTH`/`MIN_HEIGHT`، ويرسم نص الآية بخط `AmiriQuran-Regular.ttf` داخل صورة `Bitmap` مع تصغير تلقائي للخط (`1.2f px` تدريجيًا حتى `10.5f * scale`) ليتلاءم مع مساحة الويدجت.

---

## Global Invariants

- **نطاق القرآن وحد التغريدة**: الأرقام العامة للآيات محصورة دائمًا في النطاق الصحيح `1..6236`، ومجموع أعداد آيات السور الـ 114 متطابق بين [`quranApi.js`](./src/mobile/services/quranApi.js) و[`BalaghuWidgetStore.kt`](./modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetStore.kt)، والمنشورات المعروضة في التطبيق والويدجت مقيدة بحد `<= 280` حرفًا.
- **تسلسل الكتابة ومنع السباق**: تستخدم جميع مخازن `AsyncStorage` الأربعة طابور `writeQueue` تسلسليًا، وتستخدم وحدة التذكيرات طابور `operationQueue` تسلسليًا، كما يحمي `BalaghuWidgetStore` عملياته بقفل `STORE_LOCK`.
- **ترابط الخطوط والأيقونات والموارد**: تتطابق أسماء الخطوط الخمسة ورموز [`AppIcon.js`](./src/mobile/components/AppIcon.js) الـ 28 مع [`scripts/generate_icon_font.py`](./scripts/generate_icon_font.py) و[`app.json`](./app.json)، وتُحفظ موارد الإشعارات والويدجت (`notification_ayah`، `ic_widget_*`، `balaghu_widget_*`، `balaghu_ayah_widget_info`) من الحذف عبر `keep.xml` و`notifykit_keep.xml`.
- **حماية بناء Android**: يُحظر وضع أي ملفات غير أصولية (مثل `README.md`) داخل مجلدات `res/` (تحت `modules/balaghu-widget/android/src/main/res/` أو `android/app/src/main/res/`) أو داخل `android/app/src/main/assets/` حتى لا تفشل أداة AAPT2 أو تُحزم ملفات توثيق داخل APK.

---

## Global Side Effects

- **الشبكة**: طلبات `HTTP GET` إلى `https://quranapi.pages.dev/api/{surah}/{ayah}.json` من كلٍّ من شاشة التطبيق/السجل وعامل خلفية الويدجت (`BalaghuWidgetWorker`).
- **التخزين المحلي**: قراءة وكتابة 4 مفاتيح JSON في `AsyncStorage` (`@balaghu/*`) و6 مفاتيح في `SharedPreferences` (`balaghu_widget_prefs`).
- **النظام والخدمات الخلفية**: جدولة إشعارات `Notifee` الدقيقة (`SET_EXACT_AND_ALLOW_WHILE_IDLE`) ومعالجات الخلفية، وجدولة مهام `WorkManager` الدورية والفورية لويدجت أندرويد، والكتابة للحافظة، وفتح تطبيق/متصفح X عبر روابط `https://x.com/intent/tweet`.

---

## إعداد المشروع وتشغيله وبنائه ونشره

### المتطلبات
- **Node.js** `>= 18.0.0` و**npm**.
- بيئة **Expo** للمعاينة والاختبار: يعمل العرض الأساسي عبر `npm start`، غير أن اختبار الميزات الأصلية الكاملة (**إشعارات `react-native-notify-kit`** و**ويدجت Kotlin `balaghu-widget`**) يتطلب بناءً أصليًا متكاملًا (عبر **EAS Build** مثلاً ببروفايل `preview` بصيغة `apk`) لعدم تضمين الوحدات الأصلية المخصصة داخل تطبيق Expo Go القياسي.
- **EAS CLI** (`>= 16.0.0`) للبناء السحابي والنشر، و**Python 3 + `fontTools`** فقط عند الحاجة إلى إعادة توليد خط الأيقونات `BalaghuIcons.ttf`.

### التثبيت والتشغيل المحلي

```bash
# تثبيت الاعتماديات
npm install

# تشغيل خادم التطوير Metro / Expo (expo start)
npm start

# أوامر Expo المحلية المعرّفة في package.json (تتطلب Android SDK أو Xcode محليًا عند تشغيلها؛
# بينما يعتمد بناء الإصدارات في هذا المشروع على EAS Build السحابي دون Gradle المحلي)
npm run android   # expo run:android
npm run ios       # expo run:ios

# التشغيل على المتصفح (expo start --web؛ يعمل بأمان بدون الويدجت الأصلي وإشعارات الموبايل)
npm run web
```

### إعادة توليد خط الأيقونات (عند تعديل `AppIcon.js`)

```bash
python3 scripts/generate_icon_font.py
```

### البناء والنشر عبر EAS (Expo Application Services)

يعتمد المشروع في بناء الإصدارات كليًا على **EAS Build** السحابي (دون استخدام Gradle محليًا)، حيث يستبعد [`.easignore`](./.easignore) مجلد `/android` المولّد محليًا ليقوم EAS بتنفيذ `expo prebuild` وتطبيق [`plugins/withBalaghuOptimization.cjs`](./plugins/withBalaghuOptimization.cjs) وبناء وحدة [`modules/balaghu-widget`](./modules/balaghu-widget/README.md) في السحابة.

**ملاحظة التهيئة في [`eas.json`](./eas.json) و[`app.json`](./app.json):** يعرّف `eas.json` ملفي البناء `preview` (توزيع داخلي `apk`) و`production` (`autoIncrement: true`) فقط (ولا يوجد ملف `development` أو حزمة `expo-dev-client` في `package.json`)، مع تثبيت `owner: "sultanalhabsi"` و`extra.eas.projectId` في `app.json` و`appVersionSource: "remote"`. وتتطلب عمليات البناء الإنتاجي والنشر (`submit.production`) تهيئة حساب EAS وبيانات التوقيع/الاعتماد في لوحة EAS وGoogle Play Console خارج المستودع (وتنطبق إعدادات iOS بالبناء السحابي على نحوٍ مماثل فقط عند إضافة مفاتيح Apple/iOS المطلوبة في EAS).

```bash
# بناء نسخة المعاينة الداخلية (APK على Android وفق eas.json)
eas build --platform android --profile preview

# بناء نسخة الإنتاج (مع الترقيم التلقائي autoIncrement: true)
eas build --platform android --profile production

# إرسال نسخة الإنتاج إلى المتجر
eas submit --platform android --profile production
```

---

## الاختبارات والاعتماديات

### الاختبارات الآلية (`tests/`)

يضم مجلد [`tests/`](./tests/README.md) **12** ملف اختبار باستخدام مشغّل Node.js المدمج (`node --test`)، تغطي **61** حالة اختبارية عبر محاكيات في الذاكرة للزمن والتخزين والشبكة وNotifee وجسر الويدجت:

```bash
npm test
```

- **ما تغطيه الاختبارات**: مخازن `AsyncStorage` الأربعة، عميل `quranApi.js`، معاملة `publishAyah.js` وتراجعها، تخطيط الإشعارات `reminderPlanner.js` ومتحكم `createReminderController.js`، محرك تباين الألوان `colors.js`، أدوات التنسيق وفتح X، ومنطق بناء الحمولة ومصالحة المنشورات في `createWidgetSync.js`.
- **ما لا تغطيه الاختبارات الآلية**: مكوّنات React Native (`HomeScreen`، `SettingsScreen`، `AyahCard`، `ColorCustomizer`، `PublishedHistoryView`)، شيفرة Kotlin الأصلية لويدجت أندرويد (`modules/balaghu-widget/android/`، بما في ذلك `BalaghuWidgetStore.kt` و`BalaghuWidgetRenderer.kt`)، وإضافة البناء (`plugins/withBalaghuOptimization.cjs`)، وسكربت `scripts/generate_icon_font.py` — ويجري التحقق منها عبر فحص التهيئة (`npx expo config --type prebuild`)، تصدير الحزمة (`npx expo export`)، والبناء السحابي عبر EAS.

### الاعتماديات (`Dependencies`)

**الاعتماديات المباشرة في [`package.json`](./package.json) (والنسخ المثبتة في `package-lock.json`):**

| الحزمة | الإصدار في `package.json` | الإصدار المقفل | الدور |
|---|---|---|---|
| `expo` | `~54.0.36` | `54.0.36` | إطار عمل Expo وواجهة التطوير والتهيئة الأصلية |
| `react` | `19.1.0` | `19.1.0` | مكتبة React الأساسية |
| `react-native` | `0.81.5` | `0.81.5` | إطار واجهات الموبايل الأصلية |
| `react-native-notify-kit` | `^10.10.3` | `10.10.3` | محرك الإشعارات المحلية والجدولة الدقيقة وإضافة أيقونة الإشعار |
| `react-native-safe-area-context` | `~5.6.0` | `5.6.2` | إدارة المساحات الآمنة للشاشات |
| `@react-native-async-storage/async-storage` | `2.2.0` | `2.2.0` | التخزين المحلي الدائم للإعدادات والمنشورات والتذكيرات |
| `expo-clipboard` | `~8.0.8` | `8.0.8` | نسخ نصوص الآيات إلى حافظة النظام |
| `expo-font` | `~14.0.12` | `14.0.12` | تضمين الخطوط العربية وخط الأيقونات في الحزمة الأصلية والويب |
| `expo-status-bar` | `~3.0.9` | `3.0.9` | التحكم في مظهر شريط الحالة العلوي |
| `expo-build-properties` | `~1.0.10` | `1.0.10` | ضبط معماريات Android وتفعيل R8 وضغط الحزمة والموارد |

- **اعتماديات أصلية وتطويرية أخرى**:
  - [`modules/balaghu-widget/android/build.gradle`](./modules/balaghu-widget/android/build.gradle): `androidx.core:core-ktx:1.13.1` و`androidx.work:work-runtime:2.11.1` وإضافة `expo-module-gradle-plugin` (مع الاعتماد على `expo-modules-core@3.0.30` في الجذر).
  - [`scripts/generate_icon_font.py`](./scripts/generate_icon_font.py): يستورد `fontTools` من بيئة بايثون ويقرأ خطوط `@expo/vector-icons` (`15.1.1` المثبتة ضمنيًا في `node_modules` عبر تبعية `expo`).

---

## System Verification

- **اختبارات الوحدات والتكامل**:
  - Run: `npm test`
- **التحقق من تهيئة Expo والإضافات والربط التلقائي**:
  - Run: `npx expo config --type prebuild --json`
- **التحقق من تجميع حزمة الإنتاج للويب/أندرويد**:
  - Run: `npx expo export --platform android --output-dir .expo-check` *(يمكن حذف `.expo-check` بعد الانتهاء)*

---

## الترخيص

MIT
