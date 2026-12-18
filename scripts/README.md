# حزمة السكربتات المساعدة (`scripts/`)

## Overview
تحوي هذه الحزمة سكربت البناء المساعد [generate_icon_font.py](./generate_icon_font.py) المكتوب بلغة Python 3، ومهمته توليد خط أيقونات مصغَّر باسم [BalaghuIcons.ttf](../assets/fonts/BalaghuIcons.ttf) يضم فقط الأيقونات الـ 28 المستخدمة فعليًا في التطبيق (27 أيقونة من `MaterialIcons` بالإضافة إلى أيقونة `x-twitter` من `FontAwesome6_Brands`) بدل تضمين خطوط الأيقونات الكاملة داخل الحزمة النهائية.

يُصدَّر الخط الناتج إلى [BalaghuIcons.ttf](../assets/fonts/BalaghuIcons.ttf) بحجم 3,884 بايت، ويُستهلك عبر [AppIcon.js](../src/mobile/components/AppIcon.js) ويُضمَّن أصليًا في التطبيق عبر إضافة `expo-font` في [app.json](../app.json).

## Interface
- `[generate_icon_font.py:main]` — نقطة الدخول الرئيسة (`if __name__ == "__main__": main()`)؛ تنفّذ تقليص خط `MaterialIcons.ttf` ودمج محرف `x_twitter` وكتابة ملف الخط وطباعة عدد البايتات وعدد المحارف وخريطة JSON على `stdout`.
- `[generate_icon_font.py:USED_MATERIAL_ICONS]` — قائمة تضم أسماء الأيقونات الـ 27 المقتطعة من `MaterialIcons`.
- `[generate_icon_font.py:X_TWITTER_TARGET_CP]` — ثابت نقطة الترميز الهدف `0xF800` (63488 في منطقة الاستخدام الخاص Unicode PUA) المخصَّصة لأيقونة `x-twitter`.
- ثوابت المسارات:
  - `[generate_icon_font.py:ROOT]` — جذر المستودع (`Path(__file__).resolve().parent.parent`).
  - `[generate_icon_font.py:FONTS_VENDOR]` — مجلد `node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons`.
  - `[generate_icon_font.py:MI_TTF]` و`[generate_icon_font.py:MI_MAP]` — مصدر `Fonts/MaterialIcons.ttf` وخريطته `glyphmaps/MaterialIcons.json`.
  - `[generate_icon_font.py:FA_TTF]` و`[generate_icon_font.py:FA_MAP]` — مصدر `Fonts/FontAwesome6_Brands.ttf` وخريطته `glyphmaps/FontAwesome6Free.json`.
  - `[generate_icon_font.py:OUTPUT_TTF]` — مسار الإخراج [BalaghuIcons.ttf](../assets/fonts/BalaghuIcons.ttf).
- الاعتماديات البرمجية:
  - المكتبة القياسية: `pathlib.Path` و`json`.
  - مكتبة `fontTools`: الوحدات `fontTools.subset` (`load_font`, `Options`, `Subsetter`) و`fontTools.pens.ttGlyphPen.TTGlyphPen` و`fontTools.pens.transformPen.TransformPen` و`fontTools.ttLib.TTFont`.

### آلية توليد المحارف والدمج (TrueType Outlines)
لا يعتمد السكربت على تحليل مسارات SVG نصية (`<path d="...">`)؛ بل يقوم بما يلي:
1. يقتطع الأيقونات الـ 27 من `MaterialIcons.ttf` عبر `subset.Subsetter` مع الإبقاء على مقاييس `MaterialIcons` الأصلية (`unitsPerEm = 512`، `ascent = 512`، `descent = 0`) مع `options.layout_features = ["*"]` و`options.name_IDs = [1, 2, 4, 6]` وحذف الجداول `options.drop_tables = ["DSIG", "GPOS", "GSUB"]`.
2. يستخرج مخطط TrueType لمحرف `"x-twitter"` من `FontAwesome6_Brands.ttf` عند نقطة الترميز الأصلية `0xE61B` (58907 في `FontAwesome6Free.json`) باستخدام `fa_font.getGlyphSet()[fa_gname].draw(tpen)`.
3. يمرّر الرسم عبر `TransformPen` الملتف حول `TTGlyphPen(None)` بمقياس `scale = 0.88` وإزاحة مركزية `(dx, dy) = (256.0 - src_cx * 0.88, 256.0 - src_cy * 0.88)` لتوسيط المحرف بصريًا داخل صندوق `512x512` UPM، ثم يستدعي `new_glyph.recalcBounds(sub_font["glyf"])`.
4. يضيف المحرف باسم `"x_twitter"` إلى `GlyphOrder` و`glyf` و`hmtx` (بعرض تقدمي `512` وهامش أيسر `new_glyph.xMin`) ويربطه بنقطة الترميز `0xF800` في كل جدول `cmap` متوافق مع Unicode (`table.isUnicode()`).

### جدول المحارف ونقاط الترميز (28 محرفًا)
| # | اسم الأيقونة | المصدر | نقطة الترميز (Hex / PUA) | القيمة العشرية | الحرف في `AppIcon.js` |
|---|---|---|---|---|---|
| 1 | `settings` | `MaterialIcons` | `U+E8B8` | `59576` | `'\ue8b8'` |
| 2 | `auto-stories` | `MaterialIcons` | `U+E666` | `58982` | `'\ue666'` |
| 3 | `cloud-off` | `MaterialIcons` | `U+E2C1` | `58049` | `'\ue2c1'` |
| 4 | `remove` | `MaterialIcons` | `U+E15B` | `57691` | `'\ue15b'` |
| 5 | `add` | `MaterialIcons` | `U+E145` | `57669` | `'\ue145'` |
| 6 | `dark-mode` | `MaterialIcons` | `U+E51C` | `58652` | `'\ue51c'` |
| 7 | `light-mode` | `MaterialIcons` | `U+E518` | `58648` | `'\ue518'` |
| 8 | `brightness-auto` | `MaterialIcons` | `U+E1AB` | `57771` | `'\ue1ab'` |
| 9 | `notifications-none` | `MaterialIcons` | `U+E7F5` | `59381` | `'\ue7f5'` |
| 10 | `notifications-off` | `MaterialIcons` | `U+E7F6` | `59382` | `'\ue7f6'` |
| 11 | `notifications-paused` | `MaterialIcons` | `U+E7F8` | `59384` | `'\ue7f8'` |
| 12 | `schedule` | `MaterialIcons` | `U+E8B5` | `59573` | `'\ue8b5'` |
| 13 | `notifications-active` | `MaterialIcons` | `U+E7F7` | `59383` | `'\ue7f7'` |
| 14 | `open-in-new` | `MaterialIcons` | `U+E89E` | `59550` | `'\ue89e'` |
| 15 | `chevron-left` | `MaterialIcons` | `U+E5CB` | `58827` | `'\ue5cb'` |
| 16 | `history` | `MaterialIcons` | `U+E889` | `59529` | `'\ue889'` |
| 17 | `arrow-forward` | `MaterialIcons` | `U+E5C8` | `58824` | `'\ue5c8'` |
| 18 | `close` | `MaterialIcons` | `U+E5CD` | `58829` | `'\ue5cd'` |
| 19 | `tune` | `MaterialIcons` | `U+E429` | `58409` | `'\ue429'` |
| 20 | `ios-share` | `MaterialIcons` | `U+E6B8` | `59064` | `'\ue6b8'` |
| 21 | `content-copy` | `MaterialIcons` | `U+E14D` | `57677` | `'\ue14d'` |
| 22 | `check` | `MaterialIcons` | `U+E5CA` | `58826` | `'\ue5ca'` |
| 23 | `palette` | `MaterialIcons` | `U+E40A` | `58378` | `'\ue40a'` |
| 24 | `colorize` | `MaterialIcons` | `U+E3B8` | `58296` | `'\ue3b8'` |
| 25 | `refresh` | `MaterialIcons` | `U+E5D5` | `58837` | `'\ue5d5'` |
| 26 | `widgets` | `MaterialIcons` | `U+E1BD` | `57789` | `'\ue1bd'` |
| 27 | `restart-alt` | `MaterialIcons` | `U+F053` | `61523` | `'\uf053'` |
| 28 | `x-twitter` | `FontAwesome6_Brands` (المصدر `0xE61B`) | `U+F800` | `63488` | `'\uf800'` |

### المستهلكون (Consumers)
- [AppIcon.js](../src/mobile/components/AppIcon.js): يعرّف `[AppIcon.js:ICON_GLYPHS]` المتطابق بالكامل مع المحارف الـ 28 أعلاه، ويعرض المكوّن الافتراضي `[AppIcon.js:AppIcon]` المحرف داخل `<Text>` باستخدام `fontFamily: 'BalaghuIcons'`.
- [app.json](../app.json): يسجّل `"./assets/fonts/BalaghuIcons.ttf"` ضمن مصفوفة إضافة `expo-font` (تحت `expo.plugins`) لتضمينه أصليًا في بناءات أندرويد وiOS (حيث تعيد `[loadFonts.js:useAppFonts]` في [loadFonts.js](../src/mobile/theme/loadFonts.js) القيمة `true` مباشرة).
- [typography.js](../src/mobile/theme/typography.js) و[loadFonts.web.js](../src/mobile/theme/loadFonts.web.js): يربط `[typography.js:typography]` اسم العائلة `fonts.icons = 'BalaghuIcons'` ويحمّله `[loadFonts.web.js:useAppFonts]` عبر `useFonts` على الويب.

## Invariants
- `[generate_icon_font.py:USED_MATERIAL_ICONS]` و`[generate_icon_font.py:X_TWITTER_TARGET_CP]` يجب أن يبقيا متطابقين تمامًا مع مفاتيح وقيم `[AppIcon.js:ICON_GLYPHS]` عند أي إضافة أو تعديل على الأيقونات.
- `[generate_icon_font.py:main]` يحافظ على توحيد عائلة الخط بإعادة كتابة سجلات جدول `name`: تعيين `nameID` ذات القيم `1` و`4` و`6` إلى `"BalaghuIcons"`، وتعيين `nameID == 2` إلى `"Regular"` بترميز `utf_16_be` لمنصة `platformID == 3` أو `latin1` لغيرها.
- `[generate_icon_font.py:main]` يضع نقطة ترميز `x-twitter` عند `0xF800` داخل نطاق PUA لتجنب أي تصادم مع نقاط ترميز `MaterialIcons` الـ 27، مع ضبط العرض التقدمي في `hmtx` على `512` لمطابقة `MaterialIcons`.
- يتطلب تشغيل السكربت وجود حزمة `fontTools` في بيئة بايثون ووجود مجلد خطوط `@expo/vector-icons` في `node_modules` (علمًا بأن `fonttools` غير مدرجة في `package.json`، وأن `@expo/vector-icons` مثبتة ضمنيًا كاعتمادية تابعة لحزمة `expo` في `package-lock.json`).

## Side Effects
- `[generate_icon_font.py:main]` يقرأ ملفات `MaterialIcons.json` و`FontAwesome6Free.json` و`MaterialIcons.ttf` و`FontAwesome6_Brands.ttf` من `node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/`.
- `[generate_icon_font.py:main]` ينشئ المجلد `assets/fonts` إن لم يكن موجودًا (`OUTPUT_TTF.parent.mkdir(parents=True, exist_ok=True)`)، ويكتب أو يستبدل ملف [BalaghuIcons.ttf](../assets/fonts/BalaghuIcons.ttf) على القرص، ثم يطبع ملخص الحجم وعدد المحارف وخريطة JSON على `stdout`.

## Verification
- لإعادة توليد الخط بعد تعديل قائمة الأيقونات والتأكد من سلامته ونجاح اختبارات المشروع:
- Run: `python3 scripts/generate_icon_font.py`
- Run: `npm test`
