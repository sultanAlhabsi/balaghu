# `src/mobile/components`

## Overview
توفّر حزمة `src/mobile/components` مكونات واجهة المستخدم القابلة لإعادة الاستخدام في تطبيق «بلّغوا عني ولو آية»، بما يشمل بطاقات عرض الآيات مع أزرار النسخ والمشاركة والنشر، وأزرار الإجراءات المتحركة، وخط الأيقونات المخصّص، وشريط الإشعارات العائم (Snackbar)، ومنتقي السمات والألوان المخصّصة، وعارض سجل الآيات المنشورة.

## Interface
### المكونات الأساسية وخط الأيقونات
- `[AppIcon.js:ICON_GLYPHS]` و`[AppIcon.js:AppIcon]`: خريطة مجمّدة (`Object.freeze`) من ٢٨ اسم أيقونة دلالي إلى محارف Unicode PUA الخاصة بخط `'BalaghuIcons'` (المُضمّن عبر `app.json`)، ومكوّن `AppIcon({ name, size = 20, color, style })` يعرضها عبر `Text`. (يستخدم اسم الخط `'BalaghuIcons'` مباشرة بدل استيراد `typography`).
- `[XLogo.js:XLogo]`: غلاف مختصر `XLogo({ color, size = 18 })` يعرض أيقونة `'x-twitter'` (`\uf800`) عبر `[AppIcon.js:AppIcon]`.
- `[ActionButton.js:ActionButton]`: زر إجراء متحرك بخصائص `{ icon, label, onPress, theme, variant = 'default', accessibilityLabel, success = false, disabled = false }`؛ يستورد `[AppIcon.js:AppIcon]` و`[XLogo.js:XLogo]` و`[typography.js:typography]` من [../theme/README.md](../theme/README.md)، ويقرأ رموز الألوان (`accent`، `accentText`، `button`، `buttonText`، `buttonBorder`).
- `[AyahCard.js:AyahCard]`: بطاقة عرض الآية بخصائص `{ ayah, index, theme, onCopied, onError, onPost, isPublished = false, ayahFontSize = 'medium' }`؛ تستورد `Clipboard` من `expo-clipboard` و`Share` و`Animated` من `react-native` و`[ActionButton.js:ActionButton]` و`[typography.js:typography]` من [../theme/README.md](../theme/README.md)، وتعرّف دالة داخلية `[AyahCard.js:toArabicNumber]` لتحويل رقم البطاقة دون استيراد `utils/arabicFormat.js`.
- `[Snackbar.js:Snackbar]`: شريط تنبيه عائم RTL بخصائص `{ message, theme, visible, onHide }`؛ يستورد `useSafeAreaInsets` من `react-native-safe-area-context` و`[typography.js:typography]` من [../theme/README.md](../theme/README.md).

### مكونات الإعدادات والتخصيص والسجل
- `[ColorCustomizer.js:ColorCustomizer]`: منتقي السمات الجاهزة ومنتقي اللون المخصّص ثنائي المحور (Hue + Depth) بخصائص `{ theme, resolvedScheme, themePreset, customAccentColor, onSelectPreset, onChangeCustomColor, onResetDefault }`؛ يحتوي على المكوّن الداخلي غير المُصدَّر `[ColorCustomizer.js:HorizontalSpectrumSlider]` والمصفوفتين `[ColorCustomizer.js:HUE_STOPS]` (٣٦ محطة لونية) و`[ColorCustomizer.js:DEPTH_STOPS]` (٨ محطات عمق)، ويستورد `[AppIcon.js:AppIcon]` وثوابت ودوال الألوان والتباين من [../theme/README.md](../theme/README.md) (`DEFAULT_CUSTOM_ACCENT`، `DEFAULT_THEME_PRESET`، `THEME_PRESETS`، `getContrastRatio`، `hexToRgb`، `hslToHex`، `normalizeHexColor`، `rgbToHsl`) و`[typography.js:typography]`.
- `[PublishedHistoryView.js:PublishedHistoryView]`: عارض سجل المنشورات بخصائص `{ theme, ayahFontSize = 'medium', publishedNumbers, historyStore, lookupAyah, openCompose, onCopied, onError }`؛ يستورد `Clipboard` من `expo-clipboard` و`[AppIcon.js:AppIcon]` و`[ActionButton.js:ActionButton]` و`[quranApi.js:globalNumberToVerseKey]` من [../services/README.md](../services/README.md) و`[typography.js:typography]` من [../theme/README.md](../theme/README.md) و`[arabicFormat.js:formatPublishedDateLabel]` و`[arabicFormat.js:toArabicDigits]` من [../utils/README.md](../utils/README.md). يدعم استكمال حتى ٢٠ آية مفقودة من `publishedNumbers` عبر `lookupAyah` + `historyStore.mergeMissing`، وعرض البطاقات المؤقتة مع زر تحديث، وإعادة النشر في X والنسخ إلى الحافظة (ولا يحتوي على زر مشاركة نظام أو زر حذف من السجل).

### المستدعون (Callers)
- `src/mobile/screens/HomeScreen.js`: تعرض `[AyahCard.js:AyahCard]`، و`[Snackbar.js:Snackbar]`، و`[AppIcon.js:AppIcon]`.
- `src/mobile/screens/SettingsScreen.js`: تعرض `[ColorCustomizer.js:ColorCustomizer]` في تبويب المظهر، و`[PublishedHistoryView.js:PublishedHistoryView]` في شاشة السجل (بتمرير `publishedHistory` و`fetchAyahByGlobalNumber` و`openXCompose`)، و`[AppIcon.js:AppIcon]`.

## Invariants
- `[AppIcon.js:ICON_GLYPHS]` و`[AppIcon.js:AppIcon]`: جدول الأيقونات مجمّد (`Object.freeze`)، والاسم غير المعروف يعود إلى `''` دون انهيار؛ كما يثبت `AppIcon` خصائص `allowFontScaling={false}` و`accessible={false}` و`includeFontPadding: false` و`lineHeight: size`.
- `[ActionButton.js:ActionButton]`: يحافظ على حد أدنى للمس (`minHeight: 44` و`minWidth: 86`) و`accessibilityRole='button'`؛ وعند `success === true` يجبر الأيقونة على `'check'` والنص على `'تم'`، وعند `disabled === true` يعطّل الضغط والأنميشن مع شفافية `0.5`.
- `[AyahCard.js:AyahCard]`:
  - حالة النشر `effectivePublished = published || isPublished` أحادية الاتجاه بمجرد نجاح النشر في الجلسة.
  - يمنع `postingRef.current` و`effectivePublished` الإرسال المتكرر المتزامن إلى X، مع إظهار `'جاري...'` أثناء الإرسال وإعادة تعيين القفل في `finally`.
  - يسقط مقاس الخط غير المعروف إلى `typography.ayahSizes.medium`، ويعرض الآية داخل `﴿ ${ayah.text} ۝${ayah.number}﴾` مع `writingDirection: 'rtl'`، بينما يستخدم `ayah.tweetText` للنسخ والمشاركة، ويحصر جميع أخطاء الحافظة/المشاركة/النشر بتمرير رسائل عربية ثابتة إلى `onError`.
- `[Snackbar.js:Snackbar]`: يعيد `null` عند `!visible` مع `pointerEvents='none'`، ويتموضع فوق الحافة السفلية الآمنة (`insets.bottom + 18`)، ولا يعيد ضبط مؤقّت الـ `1700` مللي ثانية عند تغير `message` أثناء ظهوره.
- `[ColorCustomizer.js:ColorCustomizer]` و`HorizontalSpectrumSlider`: يطبع اللون المخصّص عبر `normalizeHexColor` مع سقوط إلى `'#1F7A5C'` (`{ r: 31, g: 122, b: 92 }`)، ويحصر نسب السحب في `[0, 1]` وعرض المسار الموجب، ويضبط `hslToHex(hue, Math.round(42 + r * 34), Math.round(46 - r * 24))`، ويعرض شارة التباين `'تباين واضح ومريح'` عند `getContrastRatio(theme.accent, theme.card) >= 4.5` وإلا `'تباين متوسط'` — قد تظهر `'تباين متوسط'` في الوضع الفاتح للألوان القريبة من الحد لأن `ensureAccessibleAccent` يفحص التباين أمام `BASE_LIGHT.background` (`#FAFAF7`) بينما يفحص `ColorCustomizer` التباين أمام `theme.card` (`#FFFFFF`). وتخضع تحديثات الألوان في `SettingsScreen.js` لمسودة معاينة لا تُحفظ إلا عند الضغط على «اعتماد اللون».
- `[PublishedHistoryView.js:PublishedHistoryView]`: يعرض السجلات المحفوظة أولًا تليها الأرقام المفقودة بترتيب معكوس كبطاقات مؤقتة، ويحد الاستكمال التلقائي عبر `lookupAyah` بـ `20` عنصرًا كحد أقصى لكل استدعاء `loadHistory` (وتُستكمل الدفعات التالية عند الضغط على زر التحديث أو إعادة فتح السجل) باستخدام `Promise.allSettled`، ويعطي أولوية العرض لمؤشر التحميل قبل حالة الفراغ (`'لا توجد آيات منشورة بعد'`)، مع سقوط آمن لعنوان الآية المؤقتة وتاريخ `'منشور سابق'`.

## Side Effects
- `[AyahCard.js:AyahCard]` و`[PublishedHistoryView.js:PublishedHistoryView]`: يكتبان `tweetText` إلى حافظة النظام عبر `Clipboard.setStringAsync` ويديران مؤقّتات `1300` مللي ثانية لإعادة زر النسخ إلى حالته.
- `[AyahCard.js:AyahCard]`: يفتح نافذة المشاركة الأصلية عبر `Share.share` ويستدعي `onPost(ayah)` (الذي يحفظ ويفتح X في `HomeScreen.js`)، ويشغّل أنميشن الدخول والضغط (`useNativeDriver: true`).
- `[PublishedHistoryView.js:PublishedHistoryView]`: يقرأ السجل عبر `historyStore.load()`، ويجلب النصوص المفقودة عبر `lookupAyah(num)` (شبكة في `SettingsScreen`)، ويدمجها في التخزين عبر `historyStore.mergeMissing(resolved)`، ويفتح X عبر `openCompose(entry.tweetText)`.
- `[ActionButton.js:ActionButton]` و`[Snackbar.js:Snackbar]`: يشغّلان أنميشن React Native (`useNativeDriver: true`)؛ ويدير `Snackbar` مؤقّت إخفاء تلقائي مدته `1700` مللي ثانية قبل استدعاء `onHide`.
- `[ColorCustomizer.js:ColorCustomizer]`: يعدّل حالة الشريط المحلية (`hue`، `depthRatio`، `trackWidth`) ويدفع التغييرات إلى المستدعي عبر `onSelectPreset` و`onChangeCustomColor` و`onResetDefault`.
- `[AppIcon.js:AppIcon]` و`[XLogo.js:XLogo]`: مكونا عرض نقيان بدون آثار جانبية.

## Verification
- Run: `npm test`
- ملاحظة: لا توجد اختبارات وحدة مخصصة لمكونات واجهة المستخدم مباشرة تحت `../../../tests/` (يتم التحقق عبر اختبارات الوحدات المساندة وبناء التطبيق).
