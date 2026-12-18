# حزمة إضافات التهيئة (`plugins/`)

## Overview
تضم هذه الحزمة إضافة تهيئة Expo مخصصة في الملف [withBalaghuOptimization.cjs](./withBalaghuOptimization.cjs)، وتتمثل مهمتها المعمارية في تقليص حجم حزمة أندرويد وتحسين بناءات الإصدار (`release`) عبر تعديل إعدادات Gradle، وقصر الموارد اللغوية المضمَّنة على العربية والإنجليزية، وحماية موارد الإشعارات والودجات من الحذف أثناء تقليص الموارد (`shrinkResources`) عند تشغيل `expo prebuild`.

تُربَط الإضافة في مصفوفة `expo.plugins` داخل [app.json](../app.json) كآخر إضافة بعد `expo-font` و`expo-build-properties` و`react-native-notify-kit`، وتستورد أدوات التعديل (`withAppBuildGradle`، `withDangerousMod`، `withGradleProperties`) من حزمة `expo/config-plugins`، وتؤثر مخرجاتها مباشرة في مشروع أندرويد المولَّد داخل [gradle.properties](../android/gradle.properties) و[build.gradle](../android/app/build.gradle) و[keep.xml](../android/app/src/main/res/raw/keep.xml).

## Interface
- `[withBalaghuOptimization.cjs:withBalaghuOptimization]` — الدالة الافتراضية المصدَّرة عبر `module.exports = withBalaghuOptimization`؛ تستقبل كائن تهيئة `config` وتطبّق عليه تعديلات Expo Config Plugins الثلاثة بالترتيب التالي ثم تُعيده:
  1. `withGradleProperties`: تعديل مصفوفة خصائص Gradle عبر `[withBalaghuOptimization.cjs:upsertGradleProperty]`.
  2. `withAppBuildGradle`: تعديل محتوى `android/app/build.gradle` عبر `[withBalaghuOptimization.cjs:addResourceConfigurations]`.
  3. `withDangerousMod` (لمنصة `'android'`): إنشاء وكتابة ملف `keep.xml` باستخدام `[withBalaghuOptimization.cjs:KEEP_XML_CONTENT]`.
- `[withBalaghuOptimization.cjs:upsertGradleProperty]` — دالة مساعدة داخلية `(properties, key, value)` تحذف أي عنصر سابق يطابق `item.type === 'property' && item.key === key` ثم تضيف `{ type: 'property', key, value: String(value) }`.
- `[withBalaghuOptimization.cjs:addResourceConfigurations]` — دالة مساعدة داخلية `(buildGradle)` تحقن `resourceConfigurations += ["ar", "en"]` داخل كتلة `defaultConfig {` في ملف `app/build.gradle`.
- `[withBalaghuOptimization.cjs:KEEP_XML_CONTENT]` — ثابت نصي داخلي يحوي مستند XML الكامل الخاص بملف `res/raw/keep.xml`.
- الربط في [app.json](../app.json):
  - مسجَّلة بالمسار `"./plugins/withBalaghuOptimization.cjs"` في نهاية `expo.plugins`.
  - تتكامل مع إضافة `expo-build-properties` (`buildArchs: ["arm64-v8a", "armeabi-v7a"]`، `enableMinifyInReleaseBuilds: true`، `enableShrinkResourcesInReleaseBuilds: true`، `enableBundleCompression: true`، `enablePngCrunchInReleaseBuilds: true`، `gifEnabled: false`) ومع إضافة `react-native-notify-kit` التي تعرّف أيقونة الإشعار الصغيرة `notification_ayah`.

## Invariants
- `[withBalaghuOptimization.cjs:upsertGradleProperty]` يضمن عدم تكرار مفتاح الخاصية في `gradle.properties` وتحويل قيمته دائمًا إلى نص عبر `String(value)`.
- `[withBalaghuOptimization.cjs:withBalaghuOptimization]` يفرض القيم الست التالية بدقة في `gradle.properties`:
  - `expo.webp.enabled` = `'false'`
  - `expo.webp.animated` = `'false'`
  - `expo.gif.enabled` = `'false'`
  - `android.enableMinifyInReleaseBuilds` = `'true'`
  - `android.enableShrinkResourcesInReleaseBuilds` = `'true'`
  - `android.enableBundleCompression` = `'true'`
- `[withBalaghuOptimization.cjs:addResourceConfigurations]` يتحقق من عدم التكرار (`if (buildGradle.includes('resourceConfigurations')) return buildGradle`)، وإلا يستبدل أول تطابق للنمط `/defaultConfig\s*\{/` لإضافة السطر `resourceConfigurations += ["ar", "en"]`.
- `[withBalaghuOptimization.cjs:KEEP_XML_CONTENT]` يفرض إبقاء الموارد التالية عبر سمة `tools:keep` داخل وسم `<resources xmlns:tools="http://schemas.android.com/tools">`:
  - `@drawable/notification_ayah`
  - `@drawable/ic_widget_*`
  - `@layout/balaghu_widget_*`
  - `@xml/balaghu_ayah_widget_info`
  (ملاحظة: يظهر فحص مجلد `android/` وجود `@drawable/notification_ayah` في `android/app/src/main/res/drawable-*`، بينما تقع موارد الويدجت `@drawable/ic_widget_*` و`@layout/balaghu_widget_*` و`@xml/balaghu_ayah_widget_info` داخل الوحدة الأصلية المربوطة تلقائيًا [`modules/balaghu-widget/android/src/main/res/`](../modules/balaghu-widget/android/src/main/README.md) وتُدمج عند تجميع موارد APK، فتمنع قواعد `keep.xml` أداة R8/shrinkResources من حذفها).

## Side Effects
- `[withBalaghuOptimization.cjs:withGradleProperties]` يعدّل `modConfig.modResults` لإدراج الخصائص الست في [gradle.properties](../android/gradle.properties)، ما يؤدي بدوره في [build.gradle](../android/app/build.gradle) إلى:
  - تفعيل `enableBundleCompression` و`minifyEnabled` و`shrinkResources` في بناء `release`.
  - تعطيل استيراد حزم Fresco الخاصة بـ GIF وWebP وAnimated WebP في كتلة `dependencies`.
- `[withBalaghuOptimization.cjs:withAppBuildGradle]` يعدّل `modConfig.modResults.contents` بإضافة `resourceConfigurations += ["ar", "en"]` داخل كتلة `android.defaultConfig` في [build.gradle](../android/app/build.gradle).
- `[withBalaghuOptimization.cjs:withDangerousMod]` ينشئ المجلد `app/src/main/res/raw` بشكل متكرر (`fs.promises.mkdir(..., { recursive: true })`) ويكتب [keep.xml](../android/app/src/main/res/raw/keep.xml) بترميز `utf8` أثناء خطوة `expo prebuild` لمنصة أندرويد.

## Verification
- لا توجد اختبارات وحدة مخصّصة لهذه الإضافة ضمن حزمة `tests/`؛ للتحقق من سلامة مجموعة اختبارات المشروع العامة:
- Run: `npm test`
- كما يمكن التحقق من أثر الإضافة الفعلي بمراجعة المخرجات المطبّقة في [gradle.properties](../android/gradle.properties) و[build.gradle](../android/app/build.gradle) و[keep.xml](../android/app/src/main/res/raw/keep.xml).
