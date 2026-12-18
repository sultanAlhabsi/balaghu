# assets/fonts

## Overview

يضم هذا المجلد ملفات الخطوط بصيغة TrueType (`.ttf`) المستخدمة لعرض النص القرآني، وواجهة المستخدم العربية، وأيقونات التطبيق على منصات Android وiOS والويب، بالإضافة إلى ويدجت Android الأصلي.

## Interface

- [`AmiriQuran-Regular.ttf`](./AmiriQuran-Regular.ttf): خط المصحف العثماني للنصوص القرآنية (`128 KiB`)، يُربط بالمفتاح `typography.fonts.quran` (`'AmiriQuran-Regular'`).
- [`IBMPlexSansArabic-Regular.ttf`](./IBMPlexSansArabic-Regular.ttf): خط الواجهة الأساسي للوزن العادي (`171 KiB`)، يُربط بالمفتاح `typography.fonts.regular` (`'IBMPlexSansArabic-Regular'`).
- [`IBMPlexSansArabic-SemiBold.ttf`](./IBMPlexSansArabic-SemiBold.ttf): خط الواجهة للوزن شبه العريض (`181 KiB`)، يُربط بالمفتاح `typography.fonts.semiBold` (`'IBMPlexSansArabic-SemiBold'`).
- [`IBMPlexSansArabic-Bold.ttf`](./IBMPlexSansArabic-Bold.ttf): خط الواجهة للوزن العريض (`184 KiB`)، يُربط بالمفتاح `typography.fonts.bold` (`'IBMPlexSansArabic-Bold'`).
- [`BalaghuIcons.ttf`](./BalaghuIcons.ttf): خط أيقونات مصغر ومخصص (`3.8 KiB`) يولّده السكربت [`generate_icon_font.py`](../../scripts/generate_icon_font.py) ليضم فقط `27` رمزًا مستخدمًا من `MaterialIcons` ورمز `'x-twitter'` المنقول إلى نقطة الترميز `0xF800`، ويُربط بالمفتاح `typography.fonts.icons` (`'BalaghuIcons'`).
- **مراجع الربط في المشروع**:
  - [`app.json`](../../app.json): يدرج الملحق `expo-font` مسارات الخطوط الخمسة كاملة لتضمينها أصليًا أثناء البناء (وتُنسخ عند prebuild إلى `android/app/src/main/assets/fonts/`).
  - [`typography.js`](../../src/mobile/theme/typography.js): يعرّف خريطة أسماء عائلات الخطوط `typography.fonts`.
  - [`loadFonts.js`](../../src/mobile/theme/loadFonts.js): دالة `useAppFonts()` للأجهزة الأصلية (Android/iOS) تعيد `true` مباشرة لأن الخطوط مضمنة في الحزمة الأصلية عبر `expo-font`.
  - [`loadFonts.web.js`](../../src/mobile/theme/loadFonts.web.js): دالة `useAppFonts()` للويب تحمّل الملفات الخمسة وقت التشغيل عبر `useFonts` و`require(...)`.
  - [`AppIcon.js`](../../src/mobile/components/AppIcon.js): يستخدم `fontFamily: 'BalaghuIcons'` مع جدول `ICON_GLYPHS`.
  - [`BalaghuWidgetRenderer.kt`](../../modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetRenderer.kt): يحمّل `fonts/AmiriQuran-Regular.ttf` عبر `Typeface.createFromAsset(context.assets, ...)` لرسم الآيات في ويدجت Android.

## Invariants

- يجب أن تتطابق أسماء الملفات ومساراتها تمامًا مع مصفوفة `expo-font` في [`app.json`](../../app.json) ومع مسارات `require` في [`loadFonts.web.js`](../../src/mobile/theme/loadFonts.web.js).
- يجب أن تطابق أسماء عائلات الخطوط في [`typography.js`](../../src/mobile/theme/typography.js) و[`AppIcon.js`](../../src/mobile/components/AppIcon.js) أسماء `PostScript` / `Family` المضمّنة داخل ملفات `.ttf`.
- عند إضافة أي أيقونة جديدة إلى `ICON_GLYPHS` في [`AppIcon.js`](../../src/mobile/components/AppIcon.js)، يجب إضافتها أولًا إلى `USED_MATERIAL_ICONS` (أو قسم FontAwesome) في [`generate_icon_font.py`](../../scripts/generate_icon_font.py) وإعادة توليد `BalaghuIcons.ttf`.
- يعتمد ويدجت Android في [`BalaghuWidgetRenderer.kt`](../../modules/balaghu-widget/android/src/main/java/com/qurandaily/widget/BalaghuWidgetRenderer.kt) على بقاء `AmiriQuran-Regular.ttf` ضمن أصول التطبيق المضمنة، ويسقط إلى `Typeface.SERIF` إذا تعذر التحميل.

## Side Effects

- تشغيل `python3 scripts/generate_icon_font.py` يعيد كتابة [`BalaghuIcons.ttf`](./BalaghuIcons.ttf) محليًا بالاعتماد على حزمة `@expo/vector-icons` داخل `node_modules`.
- تنفيذ `expo prebuild` ينسخ هذه الخطوط الخمسة إلى `android/app/src/main/assets/fonts/` وتُضمّن في حزمة Android والويب.

## Verification

- لإعادة بناء خط الأيقونات بعد تعديل الرموز: `python3 scripts/generate_icon_font.py`
- للتحقق من تجميع الحزمة وتضمين الأصول للويب أو Android: `npx expo export --platform android --output-dir .expo-check` (مع حذف `.expo-check` بعد الانتهاء)
