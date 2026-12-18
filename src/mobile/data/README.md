# `src/mobile/data`

## Overview
يمثّل مجلد `src/mobile/data` موقع مصدر البيانات المحلي السابق للآيات القرآنية في تطبيق «بلّغوا عني ولو آية»، وهو حاليًا **مجلد فارغ تمامًا على القرص** بعد إزالة الملف المحلي `ayahs.js` في شجرة العمل.

### التحوّل التاريخي الموثّق
- كان هذا المجلد يضم سابقًا الملف المحلي `src/mobile/data/ayahs.js` (قائمة آيات ثابتة ودالة `selectRandomAyahs`) كما هو موثّق في خطة الانتقال التاريخية ضمن [مواصفات أغسطس 2026](../../../docs/superpowers/specs/README.md) و[خطط التنفيذ](../../../docs/superpowers/plans/README.md) و[الملخص المرجعي في الجذر](../../../README.md).
- تم استبدال هذا المصدر المحلي فعليًا بالوحدة البعيدة `quranApi.js` داخل [../services/README.md](../services/README.md)، والتي تتكفّل الآن باختيار أرقام الآيات العشوائية غير المستبعدة (`[quranApi.js:pickRandomNumbers]`)، وتحويل الرقم الشامل إلى رقم السورة والآية (`[quranApi.js:globalNumberToVerseKey]`)، والجلب عبر الشبكة من `https://quranapi.pages.dev/api/{surahNumber}/{ayahNumber}.json` (`[quranApi.js:fetchAyahByGlobalNumber]` و`[quranApi.js:fetchRandomAyahs]`)، وتنسيق التغريدة وفق الصيغة القياسية (`[quranApi.js:formatApiAyah]`).

## Interface
- لا توجد ملفات أو رموز مُصدَّرة حاليًا (المجلد فارغ على القرص، ولا توجد أي استيرادات تشير إلى `src/mobile/data/` في الشيفرة المصدرية أو الاختبارات).

## Invariants
- None

## Side Effects
- None

## Verification
- Run: `npm test`
- ملاحظة: لا توجد اختبارات مرتبطة بهذا المجلد الفارغ؛ اختبارات بديله البعيد موجودة في `../../../tests/quranApi.test.js`.
