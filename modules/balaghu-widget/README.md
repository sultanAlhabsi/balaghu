# `balaghu-widget` Expo Local Module

## Overview

تُعدّ `balaghu-widget` وحدة Expo محلية مخصّصة لربط تطبيق React Native / Expo بويدجت الشاشة الرئيسية على نظام أندرويد. توفر الوحدة واجهة JavaScript آمنة الاختيار في `[index.js]` تتصل عبر `requireOptionalNativeModule('BalaghuWidget')` بوحدة Kotlin المسجّلة في `[expo-module.config.json]`، وتُستهلَك من طبقة الخدمات في التطبيق (`src/mobile/services/widgetSync.js` و`src/mobile/services/createWidgetSync.js`) لمزامنة الآيات وحالة النشر والسمات، وطلب التحديث الفوري، واستهلاك طابور الآيات المنشورة من الويدجت.

يدعم الجانب الأصلي نوعين من الويدجت يتشاركان الحالة نفسها: الويدجت الكلاسيكية (`BalaghuAyahWidgetProvider`) والويدجت المزخرفة «آية مزخرفة» (`BalaghuOrnateWidgetProvider`). تُحدَّث كلتاهما معًا عبر `BalaghuWidgets.updateAll`، ولا يتطلب ذلك أي تغيير في واجهة JavaScript.

## Interface

- **تنفيذ أندرويد الأصلي (`android`)**: [./android/README.md](./android/README.md) — إعدادات Gradle وقواعد ProGuard/R8 وشجرة Kotlin وموارد الويدجت.
- **بيانات الحزمة (`package.json`)**:
  - `[package.json:name]`: `"balaghu-widget"` (الإصدار `"1.0.0"`، نقطة الدخول `[package.json:main]` = `"index.js"`، ونوع الوحدة `[package.json:type]` = `"module"`).
- **تهيئة الربط التلقائي في Expo (`expo-module.config.json`)**:
  - `[expo-module.config.json:platforms]`: `["android"]`.
  - `[expo-module.config.json:android.modules]`: `["com.qurandaily.widget.BalaghuWidgetModule"]`.
- **واجهة جسر JavaScript (`index.js`)**:
  - `[index.js:syncWidgetState]`: دالة غير متزامنة تستقبل كائن الحمولة `payload`، وتحوّله عبر `JSON.stringify(payload)` وتستدعي `nativeModule.syncStateAsync(...)`، وتُعيد `Promise<boolean>` (أو `false` عند غياب الوحدة الأصلية).
  - `[index.js:refreshWidgetNow]`: دالة غير متزامنة تستدعي `nativeModule.refreshNowAsync()` لتدوير الآية وتحديث الويدجت فورًا، وتُعيد `Promise<boolean>` (أو `false` عند غياب الوحدة الأصلية).
  - `[index.js:consumePendingPublishedAyahs]`: دالة غير متزامنة تستدعي `nativeModule.consumePendingPublishedAsync()` وتحلّل السلسلة النصية JSON العائدة إلى مصفوفة آيات (أو `[]` عند الغياب أو عدم صلاحية الناتج).
- **الربط مع خدمة المزامنة في التطبيق (`src/mobile/services/createWidgetSync.js` و`src/mobile/services/widgetSync.js`)**:
  - يستورد `[src/mobile/services/widgetSync.js:widgetSync]` الدوال الثلاث من `modules/balaghu-widget/index.js` ويمررها ضمن كائن `bridge` إلى `[src/mobile/services/createWidgetSync.js:createWidgetSyncService]` مع مخزني `publishedAyahs` و`publishedHistory`.
  - يبني `[src/mobile/services/createWidgetSync.js:buildWidgetSyncPayload]` الحمولة المتوافقة مع `BalaghuWidgetStore.syncFromAppPayload`: `{ ayahs, publishedNumbers, widgetUpdateHours, theme: { themePreference, light, dark } }` حيث تنتج `[src/mobile/services/createWidgetSync.js:pickWidgetPalette]` مفاتيح الألوان العشرة (`background`, `card`, `cardMuted`, `brandSurface`, `border`, `subtleBorder`, `text`, `mutedText`, `accent`, `accentText`) لكل من السمة الفاتحة والداكنة.
  - يستهلك `[src/mobile/services/createWidgetSync.js:reconcileWidgetPublishedAyahs]` الآيات الواردة من `[index.js:consumePendingPublishedAyahs]` عبر `consumePendingPublished()` في `[src/mobile/services/createWidgetSync.js:createWidgetSyncService]`، ويطبعها بـ `normalizeAyahSnapshot` ثم يحفظها في `publishedStore.add` و`historyStore.upsert`.

## Invariants

- **عزل المنصة في التحميل**: لا يستدعي `[index.js:nativeModule]` الدالة `requireOptionalNativeModule('BalaghuWidget')` إلا عندما يكون `Platform.OS === 'android'`، وإلا يكون `null`، ويقتصر `[expo-module.config.json:platforms]` على `"android"` مع الوحدة `"com.qurandaily.widget.BalaghuWidgetModule"` فقط.
- **التراجع الآمن عند غياب الجسر الأصلي**:
  - تعيد `[index.js:syncWidgetState]` و`[index.js:refreshWidgetNow]` القيمة `false` إذا كان `nativeModule` فارغًا أو كانت الدالة الأصلية غير معرّفة (بينما لا تحمي `syncWidgetState` استدعاء `JSON.stringify` أو رفض الوعد الأصلي بـ `try/catch`).
  - تضمن `[index.js:consumePendingPublishedAyahs]` إرجاع مصفوفة دائمًا (`[]` إذا غابت الدالة الأصلية، أو لم يكن الناتج نصًا غير فارغ، أو فشل `JSON.parse`، أو لم يكن الناتج مصفوفة).
- **ثوابت عقد الحمولة بين JS والجانب الأصلي**:
  - يُصفّي `[src/mobile/services/createWidgetSync.js:buildWidgetSyncPayload]` الآيات بـ `normalizeAyahSnapshot` ويشترط `item.tweetText.length <= 280`، ويُطبع `publishedNumbers` كأعداد صحيحة فريدة ضمن `1..6236`، ويدمج الإعدادات فوق `createDefaultAppSettings()` لضمان وجود `widgetUpdateHours` و`themePreference` ولوحتي `light` و`dark`.
  - يتحقق `[src/mobile/services/createWidgetSync.js:reconcileWidgetPublishedAyahs]` من كل آية مسترجعة عبر `normalizeAyahSnapshot` ويتجاهل العناصر غير الصالحة.
- **تبعيات المضيف**: لا يعلن `package.json` أي `dependencies` أو `peerDependencies`، ويعتمد على حزم `react-native` و`expo-modules-core` المثبتة في جذر المشروع.

## Side Effects

- **الربط عند تحميل الوحدة**: يقرأ `[index.js:nativeModule]` قيمة `Platform.OS` ويستعلم عن الوحدة الأصلية `'BalaghuWidget'` عبر `expo-modules-core` وقت استيراد الملف.
- **استدعاءات الجسر الأصلي على أندرويد**:
  - `[index.js:syncWidgetState]` يستدعي `BalaghuWidget.syncStateAsync` في أندرويد، ما يحدّث `SharedPreferences` ويعيد جدولة `WorkManager` ويرسم الويدجت النشطة.
  - `[index.js:refreshWidgetNow]` يستدعي `BalaghuWidget.refreshNowAsync` في أندرويد لتدوير الآية وتحديث الويدجت وطلب تعبئة شبكية.
  - `[index.js:consumePendingPublishedAyahs]` يستدعي `BalaghuWidget.consumePendingPublishedAsync` في أندرويد مما يحذف قائمة الانتظار `"pending_published_json"` من `SharedPreferences` ويمرّرها إلى `[src/mobile/services/createWidgetSync.js:reconcileWidgetPublishedAyahs]` لتحديث مخازن التطبيق.

## Verification

- Run: `npm test` (يختبر هذا الأمر منطق جسر الويدجت والمزامنة في جانب JavaScript ضمن `tests/widgetSync.test.js`، بينما تُبنى الوحدة الأصلية على أندرويد وتُختبر عبر خدمة البناء السحابية EAS).
