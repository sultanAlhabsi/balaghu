# `src/mobile/utils`

## Overview
توفّر حزمة `src/mobile/utils` دوالّ مساعدة عامة ومستقلة عن منطق الشاشات في تطبيق «بلّغوا عني ولو آية»، وتنقسم مسؤولياتها إلى ملفين:

- `arabicFormat.js`: دوالّ نقية (Pure Functions) بدون أي اعتماديات خارجية، تتولّى تحويل الأرقام اللاتينية إلى أرقام عربية مشرقية (`٠-٩`)، وتنسيق الوقت بنظام ١٢ ساعة (`ص` / `م`)، وتحريك الساعات بأمان مع تجنّب ساعة محظورة، وتنسيق تسميات المواعيد القادمة وتواريخ النشر المحلية.
- `openXCompose.js`: دالة مساعدة تستورد `Linking` من `react-native` لفتح واجهة إنشاء منشور على منصة X (`https://x.com/intent/tweet?text=...`) عبر نظام التشغيل.

## Interface
### `arabicFormat.js`
ملف دوالّ تنسيق الأرقام والتوقيت العربي بدون أي استيرادات خارجية (`0` imports):
- `[arabicFormat.js:toArabicDigits]`: دالة مُصدَّرة `toArabicDigits(value)` تحوّل القيمة عبر `String(value)` وتستبدل كل رقم يطابق `/\d/g` بالمقابل له في المصفوفة الداخلية `[arabicFormat.js:ARABIC_DIGITS]` (`['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']`).
- `[arabicFormat.js:formatArabicTimeParts]`: دالة مُصدَّرة `formatArabicTimeParts(hours, minutes = 0)` تنسّق الساعة والدقائق بنظام ١٢ ساعة مع اللاحقة `'ص'` (`hours < 12`) أو `'م'` (`hours >= 12`)، وتحوّل `hours % 12 === 0` إلى `12`، مع حشو الدقائق بخانتين عبر الدالة الداخلية `[arabicFormat.js:padTwo]`.
- `[arabicFormat.js:formatArabicHour]`: دالة مُصدَّرة `formatArabicHour(hour)` تطبّع الساعة ضمن النطاق `0..23` وتعيد `formatArabicTimeParts(normalized, 0)`.
- `[arabicFormat.js:stepHourSafe]`: دالة مُصدَّرة `stepHourSafe(currentHour, delta, blockedHour = null)` تحرّك الساعة دائريًا ضمن ٢٤ ساعة (`0..23`)، وإذا ساوت النتيجة `blockedHour` (عندما لا يكون `null`) تتجاوزها بخطوة إضافية في نفس الاتجاه.
- `[arabicFormat.js:formatNextTriggerLabel]`: دالة مُصدَّرة `formatNextTriggerLabel(timestampMs, nowMs = Date.now())` تعيد نصًا عربيًا للموعد القادم بصيغة `اليوم الساعة ...` أو `غدًا الساعة ...` أو `<يوم>/<شهر> الساعة ...`، أو `null` إذا كان الطابع الزمني غير صالح.
- `[arabicFormat.js:formatPublishedDateLabel]`: دالة مُصدَّرة `formatPublishedDateLabel(isoString)` تحوّل نص تاريخ ISO إلى `<يوم>/<شهر>/<سنة> • <الوقت>` بالأرقام العربية المشرقية، أو تعيد `null` عند عدم صلاحية التاريخ.

### `openXCompose.js`
- `[openXCompose.js:openXCompose]`: دالة غير متزامنة مُصدَّرة `openXCompose(text)` تستورد `Linking` من `react-native`، وترمّز النص باستخدام `encodeURIComponent(text)`، وتستدعي `Linking.openURL(\`https://x.com/intent/tweet?text=${encodedText}\`)`.

### المستدعون والروابط داخل التطبيق (Callers)
- تستورد الشاشة `src/mobile/screens/SettingsScreen.js` الدوال `[arabicFormat.js:formatArabicHour]` و`[arabicFormat.js:formatNextTriggerLabel]` و`[arabicFormat.js:stepHourSafe]` و`[arabicFormat.js:toArabicDigits]` (لتنسيق الساعات في `HourStepperBox`، وعرض موعد التذكير القادم، وعرض عداد الآيات المنشورة، وتعديل ساعتي البداية والنهاية)، كما تستورد `[openXCompose.js:openXCompose]` وتمرّرها عبر الخاصية `openCompose` إلى `PublishedHistoryView`.
- يستورد المكوّن `src/mobile/components/PublishedHistoryView.js` الدالتين `[arabicFormat.js:formatPublishedDateLabel]` و`[arabicFormat.js:toArabicDigits]` لعرض تواريخ النشر وأرقام الآيات الاحتياطية، ويستدعي `openCompose(entry.tweetText)` عند إعادة الفتح في X.
- تستورد الشاشة `src/mobile/screens/HomeScreen.js` الدالة `[openXCompose.js:openXCompose]` وتمرّرها إلى `publishAyah` عند نشر آية جديدة.
- يستورد الملف `src/mobile/notifications/dailyAyahReminders.js` الدالة `[openXCompose.js:openXCompose]` ويحقنها في `createReminderController` لاستخدامها عند الضغط على إجراء النشر من الإشعار.
- ملاحظة: `App.js` و`index.js` و`modules/balaghu-widget/index.js` لا تستورد ملفات من `src/mobile/utils/` مباشرة (علمًا أن الملف الأصلي `BalaghuWidgetActionActivity.kt` يبني رابط `https://x.com/intent/tweet?text=...` بشكل مستقل على جانب Android).

## Invariants
- `[arabicFormat.js:toArabicDigits]`: يطبّق `String(value)` ويبدّل كل رقم ASCII (`/\d/g`) إلى المقابل المشرقي مع الحفاظ على بقية المحارف كما هي.
- `[arabicFormat.js:formatArabicTimeParts]`: يعتمد نظام ١٢ ساعة (`12` عند `hours % 12 === 0`) مع `'ص'` للساعات الأقل من `12` و`'م'` للساعات `>= 12`، وحشو الدقائق إلى خانتين عبر `[arabicFormat.js:padTwo]`.
- `[arabicFormat.js:formatArabicHour]`: يطبّع أي قيمة ساعة رقمية عبر `((Number(hour) % 24) + 24) % 24` ويثبت الدقائق عند `0`.
- `[arabicFormat.js:stepHourSafe]`: يحافظ على التفاف الساعة داخل `0..23` (معيارية 24) ويتخطى `blockedHour` عند التطابق إذا لم يكن `null` لمنع تصادم بداية ونهاية ساعات النشاط.
- `[arabicFormat.js:formatNextTriggerLabel]`: يعيد `null` إذا كان `!Number.isFinite(timestampMs) || timestampMs <= 0`، ويحسب فرق الأيام بين منتصف الليل المحلي لكل من الهدف و`nowMs` (`0` لليوم، `1` لغدًا، وغير ذلك `<يوم>/<شهر>`).
- `[arabicFormat.js:formatPublishedDateLabel]`: يعيد `null` إذا كان `isoString` فارغًا أو أعاد `Date.parse(isoString)` قيمة `NaN`.
- `[openXCompose.js:openXCompose]`: يمرّر النص مرمّزًا عبر `encodeURIComponent` إلى `https://x.com/intent/tweet?text=...`، ويترك أي رفض من `Linking.openURL` ينتشر إلى المستدعي دون ابتلاعه (وهو ما يعتمد عليه التراجع المعاملاتي في `publishAyah`).

## Side Effects
- `[arabicFormat.js:formatNextTriggerLabel]` و`[arabicFormat.js:formatPublishedDateLabel]`: يقرآن الوقت والمنطقة الزمنية المحلية للجهاز (`Date.now()` كقيمة افتراضية في `formatNextTriggerLabel` وتوابع `Date` المحلية) دون أي عمليات إدخال/إخراج أو تعديل حالة.
- `[openXCompose.js:openXCompose]`: أثر جانبي خارجي عبر نظام التشغيل بفتح رابط خارجي (`Linking.openURL`) لتشغيل تطبيق X أو المتصفح على شاشة إنشاء منشور.

## Verification
- Run: `npm test`
- ملفات الاختبار المرتبطة: `../../../tests/arabicFormat.test.js`، `../../../tests/openXCompose.test.js`
