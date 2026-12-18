# `src/mobile/theme`

## Overview
تُعرّف حزمة `src/mobile/theme` الهوية البصرية ونظام الألوان والخطوط ومقاسات النصوص القرآنية لتطبيق «بلّغوا عني ولو آية»، وتوفّر دعمًا للسمات الجاهزة واللون المخصّص المتوافق مع معايير تباين WCAG، إضافة إلى تكييف تحميل الخطوط بين المنصات الأصلية (Android / iOS) ومنصة الويب.

## Interface
### `colors.js`
وحدة JavaScript نقية بدون اعتماديات داخلية، مسؤولة عن ثوابت السمات وحسابات الألوان والتباين وبناء لوحة الألوان الكاملة (١٧ رمزًا لونيًا):
- `[colors.js:DEFAULT_THEME_PRESET]`: ثابت نصي مُصدَّر قيمته `'pine'`.
- `[colors.js:DEFAULT_CUSTOM_ACCENT]`: ثابت لوني مُصدَّر قيمته `'#1F7A5C'`.
- `[colors.js:THEME_PRESETS]`: مصفوفة مجمّدة (`Object.freeze`) مُصدَّرة من ٦ سمات جاهزة (`{ id, label, lightAccent, darkAccent }`): `'pine'` (`الصنوبر`: `#1F7A5C` / `#73D7B3`)، `'indigo'` (`النيلي`: `#2B5B84` / `#7DB4E8`)، `'amber'` (`الكهرماني`: `#94620E` / `#E5B75D`)، `'burgundy'` (`العنابي`: `#8B3A4C` / `#E58E9F`)، `'plum'` (`البنفسجي`: `#6A4C93` / `#B99EE3`)، `'slate'` (`الحجري`: `#475569` / `#94A3B8`).
- `[colors.js:THEME_PRESET_IDS]`: مصفوفة مجمّدة مُصدَّرة لمعرّفات السمات الستة (`['pine', 'indigo', 'amber', 'burgundy', 'plum', 'slate']`).
- `[colors.js:normalizeHexColor]`: دالة مُصدَّرة `normalizeHexColor(value)` تطبّع ألوان Hex ذات ٣ أو ٦ خانات إلى الصيغة `#RRGGBB` بأحرف كبيرة، أو تعيد `null`.
- `[colors.js:hexToRgb]`، `[colors.js:rgbToHsl]`، `[colors.js:hslToHex]`: دوالّ تحويل لوني بين صيغ Hex وRGB (`0..255`) وHSL (`h: 0..360`, `s/l: 0..100`).
- `[colors.js:getRelativeLuminance]` و`[colors.js:getContrastRatio]`: دوالّ لحساب السطوع النسبي sRGB ونسبة التباين حسب WCAG (إضافةً إلى الدالة المساعدة الداخلية `blendHex(baseHex, tintHex, ratio)` التي تمزج لونين بنسبة `[0, 1]`).
- `[colors.js:findPreset]`: دالة مُصدَّرة تبحث عن السمة في `[colors.js:THEME_PRESETS]` أو تعيد `null`.
- `[colors.js:buildThemeFromAccent]`: دالة مُصدَّرة `buildThemeFromAccent(accentHex, scheme = 'light')` تضبط اللون المخصّص عبر الدالة الداخلية `ensureAccessibleAccent` وتُرجع كائن لوحة ألوان من ١٧ رمزًا (`background`, `card`, `cardMuted`, `brandSurface`, `border`, `subtleBorder`, `text`, `mutedText`, `secondary`, `accent`, `accentText`, `button`, `buttonText`, `buttonBorder`, `shadow`, `snackbar`, `snackbarText`) اعتمادًا على لوحتي الأساس المجمّدتين `BASE_LIGHT` (`background: '#FAFAF7'`) و`BASE_DARK` (`background: '#0B0F0D'`).
- `[colors.js:getTheme]`: دالة مُصدَّرة `getTheme(scheme, options = {})` تقرأ `themePreset` و`customAccentColor` من `options`: تعيد لوحة الصنوبر الافتراضية (`DEFAULT_PINE_THEMES`) لـ `'pine'` أو أي معرّف غير معروف، وتستدعي `buildThemeFromAccent` لـ `'custom'`، أما للسمات الجاهزة الأخرى فتستخدم `preset.lightAccent` / `preset.darkAccent` مباشرة لرمز `accent` نفسه وتستخدم `blendHex` لاشتقاق الأسطح الثانوية والحدود (`brandSurface` في الداكن، و`cardMuted`, `brandSurface`, `border`, `subtleBorder`, `button`, `buttonBorder` في الفاتح).

### `typography.js`
ملف ثوابت الخطوط وأحجام نص الآيات بدون استيرادات:
- `[typography.js:typography]`: كائن مُصدَّر يضم:
  - `fonts`: `{ quran: 'AmiriQuran-Regular', regular: 'IBMPlexSansArabic-Regular', semiBold: 'IBMPlexSansArabic-SemiBold', bold: 'IBMPlexSansArabic-Bold', icons: 'BalaghuIcons' }`.
  - `ayahSizes`: `{ small: { fontSize: 20, lineHeight: 45, label: 'صغير' }, medium: { fontSize: 23, lineHeight: 52, label: 'متوسط' }, large: { fontSize: 27, lineHeight: 60, label: 'كبير' } }`.

### `loadFonts.js` و`loadFonts.web.js`
- `[loadFonts.js:useAppFonts]`: نسخة المنصات الأصلية (Android / iOS) بدون استيرادات؛ تعيد `true` مباشرة لأن الخطوط مدمجة وقت البناء عبر إضافة `expo-font` في `app.json`.
- `[loadFonts.web.js:useAppFonts]`: نسخة الويب (`*.web.js`) التي تستورد `useFonts` من `expo-font` و`[typography.js:typography]`، وتحمّل ملفات `.ttf` الخمسة من `../../../assets/fonts/` (`AmiriQuran-Regular.ttf`، `IBMPlexSansArabic-Regular.ttf`، `IBMPlexSansArabic-SemiBold.ttf`، `IBMPlexSansArabic-Bold.ttf`، `BalaghuIcons.ttf`) في وقت التشغيل وتعيد `fontsLoaded` (`boolean`).

### المستدعون (Callers)
- `App.js`: يستورد `[loadFonts.js:useAppFonts]` لاختبار جاهزية الخطوط قبل عرض `HomeScreen`.
- `src/mobile/storage/createAppSettingsStore.js` و`src/mobile/services/createWidgetSync.js` و`src/mobile/notifications/createReminderController.js`: تعتمد على رموز `colors.js` للتحقق من إعدادات السمات وحساب لوحة الألوان للويدجت وإشعارات التذكير.
- `src/mobile/screens/HomeScreen.js` و`src/mobile/screens/SettingsScreen.js` و`src/mobile/components/ColorCustomizer.js`: تستخدم `[colors.js:getTheme]` و`[colors.js:THEME_PRESETS]` ودوالّ التحويل والتباين و`[typography.js:typography]`.
- `src/mobile/components/ActionButton.js` و`AyahCard.js` و`PublishedHistoryView.js` و`Snackbar.js`: تستورد `[typography.js:typography]` (بينما يستخدم `AppIcon.js` اسم الخط `'BalaghuIcons'` مباشرة).

## Invariants
- `[colors.js:normalizeHexColor]`: يقبل فقط النصوص المطابقة لـ `/^#?([0-9a-fA-F]{3})$/` أو `/^#?([0-9a-fA-F]{6})$/` بعد `.trim()`، ويوسّع صيغة ٣ خانات إلى ٦ خانات بأحرف كبيرة مسبوقة بـ `#`، ويعيد `null` لغير ذلك.
- `[colors.js:hexToRgb]`، `[colors.js:rgbToHex]`، `[colors.js:hslToHex]`: تقيّد قيم RGB ضمن `0..255`، والدرجة `h` ضمن `[0, 360)`، والتشبع والإضاءة ضمن `[0, 100]`؛ وتعيد `blendHex` اللون الأساسي دون تعديل عند فشل تحليل أي من اللونين.
- `[colors.js:ensureAccessibleAccent]`: يسقط الألوان غير الصالحة إلى `[colors.js:DEFAULT_CUSTOM_ACCENT]` (`'#1F7A5C'`)، ويضمن تباينًا لا يقل عن `4.5` أمام `BASE_DARK.card` (`#141A17`) في الوضع الداكن أو `BASE_LIGHT.background` (`#FAFAF7`) في الوضع الفاتح (بضبط التشبع بين `35..82` إذا كان `>= 12` وتعديل الإضاءة خطوةً خطوة).
- `[colors.js:pickBestForeground]`: يختار لون النص فوق `accent` (`'#FFFFFF'` مقابل `'#06130E'` في الداكن أو `'#151B18'` في الفاتح) بناءً على أعلى نسبة تباين.
- `[colors.js:BASE_LIGHT]` و`BASE_DARK` و`DEFAULT_PINE_THEMES` و`[colors.js:THEME_PRESETS]` و`[colors.js:THEME_PRESET_IDS]`: كلها مجمّدة بـ `Object.freeze`.
- `[colors.js:getTheme]`: يطبّع `scheme` إلى `'dark'` أو `'light'`، ويعيد لوحة الصنوبر الافتراضية لأي سمة غير معروفة؛ السمات الجاهزة في `THEME_PRESETS` تُستخدم مباشرة دون تعديل إضاءتها، بينما يمر `'custom'` دائمًا عبر `[colors.js:buildThemeFromAccent]`. كما تلتزم كل لوحة راجعة بعقد المفاتيح السبعة عشر الثابتة.
- `[loadFonts.js:useAppFonts]` و`[loadFonts.web.js:useAppFonts]`: تطابق مفاتيح الخطوط على الويب القيم المعرّفة في `[typography.js:typography].fonts` لضمان اتساق أسماء الخطوط مع المنصات الأصلية.

## Side Effects
- `[loadFonts.web.js:useAppFonts]`: على منصة الويب فقط، يستدعي `useFonts` من `expo-font` مع ٥ استيرادات `require('../../../assets/fonts/*.ttf')` لتحميل وتسجيل خطوط `.ttf` غير متزامنًا وتحديث حالة المكوّن عند اكتمال التحميل.
- `colors.js` و`typography.js` و`loadFonts.js`: لا تُحدث أي آثار جانبية أو عمليات تخزين أو شبكة.

## Verification
- Run: `npm test`
- ملف الاختبار المرتبط: `../../../tests/themeColors.test.js`
