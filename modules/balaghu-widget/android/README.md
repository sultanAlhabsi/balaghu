# `balaghu-widget` Android Module (`android`)

## Overview

يمثل هذا المجلد وحدة مكتبة أندرويد الأصلية (Android Library) لحزمة `balaghu-widget`. يضبط ملف `[build.gradle]` إضافات البناء (`com.android.library` و`expo-module-gradle-plugin`) ومساحة الاسم والاعتماديات المطلوبة (`androidx.core:core-ktx` و`androidx.work:work-runtime`)، بينما يصدّر ملف `[proguard-rules.pro]` قواعد الحفظ لـ ProGuard/R8 لضمان بقاء نقاط الدخول الأصلية للويدجت وجسر Expo سليمة في نسخ الإصدار المصغّرة، ويحيل الشيفرة والموارد إلى الشجرة الفرعية في [./src/README.md](./src/README.md).

## Interface

- **شجرة المصدر والموارد (`src`)**: [./src/README.md](./src/README.md) — تحتوي على التصريح والموارد والشيفرة المصدرية تحت `./src/main/README.md`.
- **إضافات البناء (`[build.gradle:plugins]`)**:
  - `'com.android.library'`
  - `'expo-module-gradle-plugin'`
- **معرّفات الحزمة وإعدادات Android (`[build.gradle:group]`، `[build.gradle:version]`، `[build.gradle:android]`)**:
  - `group = 'com.qurandaily.widget'` و`version = '1.0.0'`
  - `[build.gradle:android.namespace]`: `"com.qurandaily.widget"`
  - `[build.gradle:android.defaultConfig.versionCode]`: `1`
  - `[build.gradle:android.defaultConfig.versionName]`: `'1.0.0'`
  - `[build.gradle:android.defaultConfig.consumerProguardFiles]`: `'proguard-rules.pro'`
- **الاعتماديات (`[build.gradle:dependencies]`)**:
  - `implementation "androidx.core:core-ktx:1.13.1"`
  - `implementation "androidx.work:work-runtime:2.11.1"`
- **قواعد ProGuard/R8 المصدرة (`proguard-rules.pro`)**:
  - `[proguard-rules.pro:BalaghuAyahWidgetProvider]`: `-keep class com.qurandaily.widget.BalaghuAyahWidgetProvider { *; }`
  - `[proguard-rules.pro:BalaghuWidgetActionActivity]`: `-keep class com.qurandaily.widget.BalaghuWidgetActionActivity { *; }`
  - `[proguard-rules.pro:BalaghuWidgetWorker]`: `-keep class com.qurandaily.widget.BalaghuWidgetWorker { public <init>(android.content.Context,androidx.work.WorkerParameters); }`
  - `[proguard-rules.pro:BalaghuWidgetModule]`: `-keep class com.qurandaily.widget.BalaghuWidgetModule { *; }`
  - `[proguard-rules.pro:BalaghuOrnateWidgetProvider]`: `-keep class com.qurandaily.widget.BalaghuOrnateWidgetProvider { *; }` (مزوّد الويدجت المزخرفة).

## Invariants

- لا تحتوي ملفات الإعداد التصريحية (`build.gradle` و`proguard-rules.pro`) على شروط أو ثوابت برمجية تنفيذية بحد ذاتها، غير أن العقود البنائية التالية واجبة الحفظ:
  - يجب أن تتطابق أسماء الفئات ومسار الحزمة في `[build.gradle:android.namespace]` (`"com.qurandaily.widget"`) وقواعد الحفظ في `[proguard-rules.pro:BalaghuAyahWidgetProvider]` و`[proguard-rules.pro:BalaghuWidgetActionActivity]` و`[proguard-rules.pro:BalaghuWidgetWorker]` و`[proguard-rules.pro:BalaghuWidgetModule]` مع الفئات المعرّفة داخل `./src/main/java/com/qurandaily/widget/` ومع إعلان `AndroidManifest.xml` و`expo-module.config.json`.
  - يجب الإبقاء على `[proguard-rules.pro:BalaghuWidgetWorker]` محافظًا على الباني العام `(android.content.Context, androidx.work.WorkerParameters)` كي يتمكن `WorkManager` من إنشاء العامل بالانعكاس في نسخ الإصدار المفعّل فيها R8.
  - لا يُعرّف `[build.gradle:android]` قيم `compileSdk` أو `minSdk` أو `targetSdk` محليًا، بل يعتمد على القيم الافتراضية التي توفرها إضافة `'expo-module-gradle-plugin'` (`[build.gradle:plugins]`).

## Side Effects

- لا تُحدث ملفات الإعداد في هذا المجلد آثارًا جانبية وقت التشغيل، بينما يُصدّر `[build.gradle:android.defaultConfig.consumerProguardFiles]` قواعد `proguard-rules.pro` إلى التطبيق المستضيف أثناء تجميع حزمة أندرويد في R8/ProGuard (وتقع الآثار الجانبية التنفيذية الفعلية في الشيفرة الأصلية الموثقة داخل [./src/README.md](./src/README.md)).

## Verification

- Run: `npm test` (يختبر هذا الأمر منطق جسر الويدجت والمزامنة في جانب JavaScript ضمن `tests/widgetSync.test.js`، بينما تُبنى وحدة Gradle/Android الأصلية وتُتحقق عبر خدمة البناء السحابية EAS دون تشغيل Gradle محليًا).
