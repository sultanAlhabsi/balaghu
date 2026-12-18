# `balaghu-widget` Android Main (`src/main`)

## Overview

يمثل هذا المجلد نقطة التجميع الرئيسية لمكونات أندرويد في وحدة `balaghu-widget`؛ إذ يضم ملف التصريح `[AndroidManifest.xml]`، وشجرة شيفرة Kotlin الموثقة في [./java/README.md](./java/README.md)، وموارد أندرويد الثابتة تحت `res/` (الأيقونات المتجهة، وتخطيطات الويدجت الثلاثة، والنصوص العربية، وملف تعريف مزوّد الويدجت). وبحسب قيود مترجم موارد أندرويد (`AAPT2`)، لا يُسمح بإنشاء أي ملفات `.md` داخل `res/` أو مجلداته الفرعية، ولذلك جرى توثيق جميع ملفات `res/` الثمانية بالكامل داخل هذا العقد.

## Interface

### 1. المجلدات الفرعية البرمجية
- **شيفرة Kotlin (`java`)**: [./java/README.md](./java/README.md) — التسلسل الهرمي المؤدي إلى الحزمة البرمجية `com.qurandaily.widget` (`BalaghuAyahWidgetProvider`، و`BalaghuWidgetActionActivity`، و`BalaghuWidgetModule`، و`BalaghuWidgetRenderer`، و`BalaghuWidgetStore`، و`BalaghuWidgetWorker`).

### 2. ملف التصريح (`AndroidManifest.xml`)
- `[AndroidManifest.xml:com.qurandaily.widget.BalaghuAyahWidgetProvider]`: تسجيل مستقبل بث (`<receiver>`) مُصدَّر (`android:exported="true"`) بعنوان `android:label="@string/balaghu_widget_name"`، يلتقط الحدث `android.appwidget.action.APPWIDGET_UPDATE` في `<intent-filter>` ويربط بيانات التعريف `android.appwidget.provider` بالمورد `@xml/balaghu_ayah_widget_info`.
- `[AndroidManifest.xml:com.qurandaily.widget.BalaghuWidgetActionActivity]`: تسجيل نشاط (`<activity>`) غير مُصدَّر (`android:exported="false"`) بمظهر شفاف بلا شريط عنوان (`android:theme="@android:style/Theme.Translucent.NoTitleBar"`)، ومستبعد من قائمة التطبيقات الحديثة (`android:excludeFromRecents="true"`)، وبلا سجل تنقل (`android:noHistory="true"`).

### 3. موارد الأيقونات المتجهة (`res/drawable/`)
جميع الأيقونات معرّفة بوسم `<vector>` بأبعاد `24dp × 24dp` ونافذة رسم `24 × 24` ولون تعبئة أبيض خالص `#FFFFFF` لتلوينها برمجيًا عبر `setColorFilter` في `BalaghuWidgetRenderer`:
- `res/drawable/ic_widget_book.xml` (`[res/drawable/ic_widget_book.xml:R.drawable.ic_widget_book]`): أيقونة مصحف/كتاب مفتوح تُستخدم في شارة العلامة التجارية داخل التخطيط الكبير (`widget_brand_icon`).
- `res/drawable/ic_widget_refresh.xml` (`[res/drawable/ic_widget_refresh.xml:R.drawable.ic_widget_refresh]`): أيقونة تحديث دائرية تُستخدم داخل زر التحديث (`btn_refresh_icon`) في جميع التخطيطات.
- `res/drawable/ic_widget_x.xml` (`[res/drawable/ic_widget_x.xml:R.drawable.ic_widget_x]`): شعار منصة X يُستخدم داخل زر النشر (`btn_publish_icon`) في جميع التخطيطات.

### 4. موارد التخطيطات (`res/layout/`)
تُعرّف التخطيطات الثلاثة بنية `FrameLayout` الجذرية (`@+id/widget_root`) مع خلفية `ImageView` (`@+id/widget_card_bg`) وتنسيق داخلي عمودي، وتفرض `android:layoutDirection="ltr"` في أشرطة الرأس والتذييل وزر النشر لضمان تموضع زر التحديث وتلميح الفتح يسارًا وبيانات السورة وزر النشر يمينًا:
- `res/layout/balaghu_widget_compact.xml` (`[res/layout/balaghu_widget_compact.xml:R.layout.balaghu_widget_compact]`):
  - الحشوة الخارجية: `11dp`.
  - شريط الرأس: زر التحديث `@+id/btn_refresh` (`30dp × 30dp`، يضم `@+id/btn_refresh_bg` و`@+id/btn_refresh_icon` بحجم `16dp × 16dp`)، ونص السورة والآية `@+id/widget_meta` (`12sp` عريض، نص افتراضي `"سورة الفاتحة • آية ١"`، لون `#151B18`). لا يحتوي هذا التخطيط على `widget_kicker` أو شارة العلامة أو الفاصل.
  - جسم الويدجت: `@+id/widget_ayah_image` (`scaleType="fitCenter"`, `contentDescription="@string/balaghu_widget_name"`).
  - شريط التذييل: التلميح `@+id/widget_tap_hint` (`@string/balaghu_widget_tap_hint_compact`، `10sp`، لون `#69746E`)، وزر النشر `@+id/btn_publish` (`84dp × 28dp`، يضم `@+id/btn_publish_bg` و`@+id/btn_publish_label` بحجم `11sp` و`@+id/btn_publish_icon` بحجم `12dp × 12dp`).
- `res/layout/balaghu_widget_medium.xml` (`[res/layout/balaghu_widget_medium.xml:R.layout.balaghu_widget_medium]`):
  - الحشوة الخارجية: `14dp` أفقيًا و`12dp` عموديًا.
  - شريط الرأس: `@+id/btn_refresh` (`34dp × 34dp`، أيقونة `18dp × 18dp`)، وعمود بيانات يميني يضم العنوان التمهيدي `@+id/widget_kicker` (`@string/balaghu_widget_kicker`، `11sp`، لون `#1F7A5C`) ثم `@+id/widget_meta` (`13sp`).
  - جسم الويدجت: `@+id/widget_ayah_image` (حشوة علوية وسفلية `6dp`).
  - شريط التذييل: `@+id/widget_tap_hint` (`@string/balaghu_widget_tap_hint`، `11sp`)، و`@+id/btn_publish` (`96dp × 34dp`، نص `12sp`، أيقونة `14dp × 14dp`).
- `res/layout/balaghu_widget_large.xml` (`[res/layout/balaghu_widget_large.xml:R.layout.balaghu_widget_large]`):
  - الحشوة الخارجية: `16dp`.
  - شريط الرأس: `@+id/btn_refresh` (`36dp × 36dp`، أيقونة `19dp × 19dp`)، وعمود `@+id/widget_kicker` (`12sp`) و`@+id/widget_meta` (`14sp`)، وشارة العلامة (`38dp × 38dp`، تضم `@+id/widget_brand_bg` و`@+id/widget_brand_icon` بحجم `20dp × 20dp` بأيقونة `@drawable/ic_widget_book`).
  - الفاصل والجسم: خط فاصل `@+id/widget_divider` بارتفاع `1dp` (هامش علوي `10dp` وسفلي `8dp`) يسبق `@+id/widget_ayah_image`.
  - شريط التذييل: `@+id/widget_tap_hint` (`@string/balaghu_widget_tap_hint`، `12sp`)، و`@+id/btn_publish` (`108dp × 36dp`، نص `13sp`، أيقونة `15dp × 15dp`).

### 5. موارد النصوص (`res/values/strings.xml`)
تعرّف `[res/values/strings.xml:R.string.*]` ثمانية موارد نصية عربية للويدجت وإمكانية الوصول:
- `balaghu_widget_name`: `"آية من بلغوا"`
- `balaghu_widget_description`: `"تعرض آية قرآنية تتجدد تلقائيًا مع إمكانية النشر المباشر على منصة X"`
- `balaghu_widget_kicker`: `"بلغوا عني ولو آية"`
- `balaghu_widget_publish`: `"نشر"`
- `balaghu_widget_refresh_desc`: `"تحديث الآية"`
- `balaghu_widget_publish_desc`: `"نشر الآية على منصة X"`
- `balaghu_widget_tap_hint`: `"اضغط للتصفح داخل التطبيق"`
- `balaghu_widget_tap_hint_compact`: `"فتح التطبيق"`

### 6. بيانات تعريف مزوّد الويدجت (`res/xml/balaghu_ayah_widget_info.xml`)
- `[res/xml/balaghu_ayah_widget_info.xml:appwidget-provider]`: يضبط أبعاد الويدجت الأساسية والحد الأدنى للتغيير `110dp × 110dp` (`minWidth`، `minHeight`، `minResizeWidth`، `minResizeHeight`)، والحد الأقصى `540dp × 480dp` (`maxResizeWidth`، `maxResizeHeight`)، والهدف الافتراضي للشبكة `4 × 2` خلايا (`targetCellWidth="4"`, `targetCellHeight="2"`)، مع تمكين تغيير الحجم في الاتجاهين (`resizeMode="horizontal|vertical"`)، وتصنيف الشاشة الرئيسية (`widgetCategory="home_screen"`)، والتخطيط الابتدائي `@layout/balaghu_widget_medium`، والوصف `@string/balaghu_widget_description`.

## Invariants

- **عقد التصريح الأمني والظهور**: يجب أن يبقى `[AndroidManifest.xml:com.qurandaily.widget.BalaghuAyahWidgetProvider]` بوضع `android:exported="true"` لاستقبال بث النظام `APPWIDGET_UPDATE`، بينما يظل `[AndroidManifest.xml:com.qurandaily.widget.BalaghuWidgetActionActivity]` داخليًا (`android:exported="false"`) وشفافًا بلا سجل أو ظهور في التطبيقات الحديثة.
- **تعطيل التحديث التلقائي للنظام**: يضبط `[res/xml/balaghu_ayah_widget_info.xml:android:updatePeriodMillis="0"]` فترة التحديث النظامية على الصفر لأن الجدولة الدورية مُدارة حصريًا عبر `WorkManager` في `BalaghuWidgetWorker`.
- **تطابق معرّفات العرض والأبعاد مع محرك الرسم**: تعتمد جميع التخطيطات الثلاثة (`[res/layout/balaghu_widget_compact.xml:widget_root]`، `[res/layout/balaghu_widget_medium.xml:widget_root]`، `[res/layout/balaghu_widget_large.xml:widget_root]`) على نفس مجموعة المعرّفات المشتركة (`widget_root`، `widget_card_bg`، `btn_refresh`، `btn_refresh_bg`، `btn_refresh_icon`، `widget_meta`، `widget_ayah_image`، `widget_tap_hint`، `btn_publish`، `btn_publish_bg`، `btn_publish_label`، `btn_publish_icon`)، مع اقتصار `widget_kicker` على المتوسط والكبير، واقتصار `widget_brand_bg` و`widget_brand_icon` و`widget_divider` على الكبير.
- **تلوين المتجهات والصور الديناميكية**: تلتزم ملفات `res/drawable/*.xml` بتعبئة `#FFFFFF` (`[res/drawable/ic_widget_book.xml:fillColor="#FFFFFF"]`، `[res/drawable/ic_widget_refresh.xml:fillColor="#FFFFFF"]`، `[res/drawable/ic_widget_x.xml:fillColor="#FFFFFF"]`) كي ينجح تلوينها عبر `setColorFilter`، وتخلو عناصر `ImageView` الديناميكية (`widget_card_bg`، `btn_refresh_bg`، `btn_publish_bg`، `widget_brand_bg`، `widget_divider`، `widget_ayah_image`) من `android:src` في XML لاعتمادها على صور `Bitmap` المولدة وقت التشغيل، مع تعيين `importantForAccessibility="no"` للأيقونات والخلفيات الزخرفية.
- **سلامة مجلد `res/` مع `AAPT2`**: يُمنع وضع أي ملفات غير موارد أندرويد (مثل ملفات `.md`) داخل `res/` أو مجلداته الفرعية حتى لا يفشل تجميع الموارد في `AAPT2`.

## Side Effects

- يُدمج `[AndroidManifest.xml]` مستقبل البث `BalaghuAyahWidgetProvider` ونشاط الإجراء `BalaghuWidgetActionActivity` في ملف تصريح التطبيق النهائي أثناء البناء، بينما لا تُنتج ملفات XML الثابتة تحت `res/` أي آثار جانبية تنفيذية بذاتها (تقع جميع الآثار التشغيلية داخل [./java/README.md](./java/README.md)).

## Verification

- Run: `npm test` (يختبر هذا الأمر منطق جسر الويدجت والمزامنة في جانب JavaScript ضمن `tests/widgetSync.test.js`، بينما تُبنى حزمة Kotlin وموارد XML عبر خدمة البناء السحابية EAS).
