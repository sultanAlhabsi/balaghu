# assets/images

## Overview

يضم هذا المجلد ملفات الصور الثابتة بصيغة `PNG` المستخدمة لأيقونة التطبيق، والأيقونة التكيفية لنظام Android، وشاشة البداية، والأيقونة الصغيرة لإشعارات التذكير اليومي.

## Interface

- [`app-icon.png`](./app-icon.png): صورة PNG بأبعاد `1024 × 1024` (8-bit RGB، ~`281 KiB`). مرجعها في [`app.json`](../../app.json) هو `expo.icon` (`"./assets/images/app-icon.png"`).
- [`adaptive-icon.png`](./adaptive-icon.png): صورة PNG بأبعاد `1024 × 1024` (8-bit RGB، ~`281 KiB`). مرجعها في [`app.json`](../../app.json) هو `expo.android.adaptiveIcon.foregroundImage` (`"./assets/images/adaptive-icon.png"`) مع خلفية `#06100D`.
- [`splash.png`](./splash.png): صورة PNG بأبعاد `1242 × 1242` (8-bit RGB، ~`549 KiB`). مرجعها في [`app.json`](../../app.json) هو `expo.splash.image` (`"./assets/images/splash.png"`) مع `resizeMode: "contain"` و`backgroundColor: "#06100D"`.
- [`notification-icon.png`](./notification-icon.png): صورة PNG بأبعاد `96 × 96` مع قناة شفافية (`8-bit RGBA`، ~`3.6 KiB`). مرجعها في [`app.json`](../../app.json) ضمن إعدادات إضافة `react-native-notify-kit` كأيقونة صغيرة باسم `"notification_ayah"` (`"type": "small"`). ويُستخدم الاسم `"notification_ayah"` برمجيًا عبر الثابت `NOTIFICATION_SMALL_ICON` في [`reminderPlanner.js`](../../src/mobile/notifications/reminderPlanner.js)، ويُحفظ من تقليص الموارد عبر `notifykit_keep.xml` و[`withBalaghuOptimization.cjs`](../../plugins/withBalaghuOptimization.cjs).

## Invariants

- يجب أن تبقى جميع الملفات بصيغة `PNG` وبأسماء مطابقة تمامًا لمراجع [`app.json`](../../app.json).
- يجب أن يحتفظ [`notification-icon.png`](./notification-icon.png) بقناة الشفافية (`RGBA`) كأيقونة إشعار صغيرة متوافقة مع Android، وأن يبقى الاسم المسجل في إضافة `react-native-notify-kit` مساويًا لـ `notification_ayah` ليطابق `NOTIFICATION_SMALL_ICON` في [`reminderPlanner.js`](../../src/mobile/notifications/reminderPlanner.js) وقواعد `tools:keep` في `keep.xml` و`notifykit_keep.xml`.
- أي تغيير في أسماء الصور أو مساراتها يتطلب تحديث [`app.json`](../../app.json) وإعادة التوليد عبر `expo prebuild` (أو عبر بناء EAS السحابي).

## Side Effects

- عند تشغيل `expo prebuild` أو البناء عبر EAS، تُحوَّل هذه الصور تلقائيًا إلى موارد كثافات الشاشة (`mdpi` حتى `xxxhdpi`) داخل `android/app/src/main/res/drawable-*` و`mipmap-*`.

## Verification

- للتحقق من صحة ربط الصور وإعدادات الملحقات في تهيئة Expo: `npx expo config --type prebuild`
- للتحقق من اختبارات وحدات المشروع: `npm test`
