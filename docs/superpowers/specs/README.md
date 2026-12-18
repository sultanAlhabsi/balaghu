# docs/superpowers/specs

## Overview

يحتوي هذا المجلد على مواصفات التصميم المعماري التاريخية المُعدة في `2026-08-03` و`2026-08-04` لتوثيق القرارات التأسيسية لجلب الآيات القرآنية عن بُعد، واستبعاد الآيات المنشورة، وتجاوز مشكلة اتصال IPv6 على أجهزة Android.

## Interface

- [`2026-08-03-remote-quran-ayahs-design.md`](./2026-08-03-remote-quran-ayahs-design.md): وثيقة التصميم الأساسية التي تقرر الاعتماد على جلب النص القرآني عبر HTTPS دون تخزين نصوص آيات للشاشة الرئيسية، وحفظ الأرقام العامة فقط (`@balaghu/published-ayah-numbers-v1`)، وإدارة حالات `HomeScreen` (`initialLoading`, `ready`, `refreshing`, `error`)، وآلية التراجع عند فشل فتح واجهة X، وسياسة الدفعات (`6` مرشحين × `4` دفعات بمهلة `8` ثوانٍ وحد `280` حرفًا).
- [`2026-08-04-quran-api-network-compatibility-design.md`](./2026-08-04-quran-api-network-compatibility-design.md): وثيقة تصميم تعديلية تشخص فشل الوصول إلى `api.alquran.cloud` على المنفذ 443 عبر IPv6 على Android، وتقرر الانتقال إلى `https://quranapi.pages.dev/api/{surah}/{ayah}.json` مع الاحتفاظ محليًا بقائمة أعداد آيات السور فقط (دون نصوص قرآنية) وقراءة الحقول `arabic1` و`surahNameArabic` والتحقق من تطابق `surahNo` و`ayahNo`.

## Invariants

- تعكس هذه المواصفات **مرحلة تصميم تاريخية سابقة** (`2026-08-03` و`2026-08-04`) وليست وصفًا محدثًا لجميع ميزات الشيفرة الراهنة؛ الفروق الرئيسة بين المواصفات والتنفيذ الحالي تشمل:
  - نُسخ قرار `api.alquran.cloud` في مواصفة `2026-08-03` بمواصفة `2026-08-04`، وهو ما يطبقه [`quranApi.js`](../../../src/mobile/services/quranApi.js) حاليًا.
  - أدرجت مواصفة `2026-08-03` بند «شاشة لإدارة أو تصدير أو مسح سجل الآيات المنشورة» ضمن «خارج النطاق»، وحصرت التخزين بالأرقام العامة فقط؛ أما التطبيق الحالي فقد أضاف لاحقًا [`publishedHistory.js`](../../../src/mobile/storage/publishedHistory.js) لحفظ لقطات الآيات المنشورة وتوقيتها، وواجهة لعرض السجل ونسخ الآيات وإعادة نشرها عبر `PublishedHistoryView` داخل [`SettingsScreen.js`](../../../src/mobile/screens/SettingsScreen.js) (دون إجراءات حذف أو تصدير أو مسح).
  - توسّعت [`HomeScreen.js`](../../../src/mobile/screens/HomeScreen.js) لدعم اختيار عدد الآيات المعروضة (`3` أو `5` عبر `homeAyahCount`) بدل الثبات على ثلاث بطاقات فقط، بالإضافة إلى الإشعارات المجدولة ([`reminderPlanner.js`](../../../src/mobile/notifications/reminderPlanner.js) الذي يتضمن `FALLBACK_TEST_AYAH` لاختبار الإشعار فقط) ومزامنة الويدجت ([`widgetSync.js`](../../../src/mobile/services/widgetSync.js)).
- يظل مبدأ جلب آيات الشاشة الرئيسية من الشبكة فقط وعدم عرض آيات احتياطية عند فشل الاتصال ساريًا كما أقرّته المواصفتان.

## Side Effects

- لا توجد آثار جانبية تشغيلية؛ يحتوي المجلد على ملفات Markdown تصميمية ساكنة فقط.

## Verification

- المراجعة اليدوية لمقارنة القرارات التاريخية بالوضع الراهن للشيفرة، مع تشغيل اختبارات المشروع للتحقق من سلوك الوحدات الحالي:
  - `npm test` (ينفذ `node --test`)
