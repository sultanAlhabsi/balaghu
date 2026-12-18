# `src/mobile/screens`

## Overview
تمثّل حزمة `src/mobile/screens` طبقة الشاشات الرئيسية في تطبيق «بلّغوا عني ولو آية»، وتجمع بين العرض اليومي للآيات وإدارة دورة حياة التطبيق والتكامل مع الخدمات والتخزين والإشعارات والويدجت (`HomeScreen.js`)، وبين لوحة الإعدادات الشاملة وعارض سجل المنشورات (`SettingsScreen.js`).

تعتمد هذه الشاشات على الحزم الشقيقة: [../components/README.md](../components/README.md)، و[../notifications/README.md](../notifications/README.md)، و[../services/README.md](../services/README.md)، و[../storage/README.md](../storage/README.md)، و[../theme/README.md](../theme/README.md)، و[../utils/README.md](../utils/README.md).

## Interface
### `HomeScreen.js`
- `[HomeScreen.js:HomeScreen]`: المكوّن الافتراضي المُصدَّر للشاشة الرئيسية (بدون خصائص `props`). تستدعيه `App.js` داخل `<SafeAreaProvider>` بعد جاهزية الخطوط عبر `[loadFonts.js:useAppFonts]`.
- الحالة والمراجع (`State` & `Refs`):
  - الحالات: `settings` (تُهيّأ عبر `[createAppSettingsStore.js:createDefaultAppSettings]`)، `settingsVisible` (`false`)، `displayedAyahs` (`[]`)، `initialLoading` (`true`)، `refreshing` (`false`)، `loadError` (`''`)، `snackbar` (`{ visible: false, message: '' }`)، و`publishedGlobalNumbers` (`Set`).
  - المراجع: `settingsRef` و`displayedAyahsRef` (مرآتان متزامنتان للحالة)، `publishedNumbers` (`Set` للأرقام المنشورة)، `seenNumbers` (`Set` للأرقام المعروضة خلال الجلسة)، `publishedNumbersLoaded` (`boolean`)، `requestId` (`number`)، و`brandScale` (`Animated.Value(0.94)`).
- المعالجات والتدفقات:
  - `[HomeScreen.js:loadAyahs]` و`[HomeScreen.js:refreshAyahs]`: تحميل الآيات العشوائية عبر `[quranApi.js:fetchRandomAyahs]` مع استبعاد المنشور والمشاهد مسبقًا، ودعم Pull-to-Refresh.
  - `[HomeScreen.js:postAyah]`: نشر الآية عبر `[publishAyah.js:publishAyah]` مع `[publishedAyahs.js:publishedAyahs]` و`[publishedHistory.js:publishedHistory]` و`[openXCompose.js:openXCompose]`.
  - `[HomeScreen.js:syncWidgetSnapshot]` و`[HomeScreen.js:refreshWidget]`: مزامنة الحالة مع الويدجت واستهلاك منشوراته المعلقة عبر `[widgetSync.js:widgetSync]`.
  - `[HomeScreen.js:updateAppSettings]`: تحديث الإعدادات عبر `[appSettings.js:appSettings]` ومزامنة الويدجت والتذكيرات (`[dailyAyahReminders.js:dailyAyahReminders]`) وقائمة الآيات المعروضة.
- واجهة العرض: رأس الصفحة (زر `'settings'`، العنوان، شعار `'auto-stories'` المتحرك)، قائمة بطاقات `[AyahCard.js:AyahCard]` أو حالات التحميل والخطأ (`'cloud-off'` وزر `'إعادة المحاولة'`)، الطبقة العلوية المشروطة `<SettingsScreen>`، والشريط العائم `[Snackbar.js:Snackbar]`.

### `SettingsScreen.js`
- `[SettingsScreen.js:SettingsScreen]`: المكوّن الافتراضي المُصدَّر لشاشة الإعدادات وسجل المنشورات (`styles.overlayRoot` بوضع ملء الشاشة). يقبل الخصائص `{ systemColorScheme, settings, onUpdateSettings, onRefreshWidget, onClose, onShowMessage, publishedNumbers, reminderController }` (تمرّر `HomeScreen.js` أيضًا الخاصية `theme` عند استدعائه، لكن `SettingsScreen` لا يفككها ويحسب السمة محليًا عبر `[colors.js:getTheme]` انطلاقًا من مسودة المظهر `draftAppearance`).
- المكوّنات والدوالّ المساعدة الداخلية: `[SettingsScreen.js:SegmentedRow]`، `[SettingsScreen.js:HourStepperBox]`، `[SettingsScreen.js:SectionCard]`، و`[SettingsScreen.js:getPermissionPresentation]`.
- ثوابت الخيارات الداخلية: `[SettingsScreen.js:THEME_OPTIONS]` (`dark`, `light`, `system`)، `[SettingsScreen.js:FONT_SIZE_OPTIONS]` (`large`, `medium`, `small`)، `[SettingsScreen.js:AYAH_COUNT_OPTIONS]` (`5`, `3`)، `[SettingsScreen.js:INTERVAL_OPTIONS]` (`3`, `2`, `1`)، و`[SettingsScreen.js:WIDGET_INTERVAL_OPTIONS]` (`24`, `6`, `1`).
- مسارا العرض (`activeView`: `'main' | 'history'`):
  - `'main'`: بطاقة «المظهر والألوان» (تضم `[ColorCustomizer.js:ColorCustomizer]` وشريط المعاينة المثبت `previewActionBar` للقبول أو الإلغاء)، بطاقة «عرض الآيات» (حجم الخط + معاينة حية + عدد الآيات)، بطاقة «ويدجيت الشاشة الرئيسية» (على Android فقط)، بطاقة «التذكيرات اليومية» (التفعيل، شريط الحالة مع الاستئناف الفوري، الفاصل الزمني، ساعات النشاط، و`HourStepperBox`)، بطاقة «اختبار الإشعارات والصلاحيات» (تشخيص الحالة وإرسال إشعار تجريبي)، وبطاقة الانتقال إلى «سجل المنشورات».
  - `'history'`: يعرض `[PublishedHistoryView.js:PublishedHistoryView]` مربوطًا بـ `[publishedHistory.js:publishedHistory]` و`[quranApi.js:fetchAyahByGlobalNumber]` و`[openXCompose.js:openXCompose]`.

## Invariants
- `[HomeScreen.js:loadAyahs]` و`refreshAyahs`: يمنع عداد `requestId.current` أي سباق بين الطلبات المتزامنة (أو بعد إلغاء تركيب المكوّن عبر `active = false`)، ويمنع `refreshAyahs` إعادة الدخول أثناء `refreshing || initialLoading`.
- `[HomeScreen.js:loadAyahs]` و`postAyah`: يحمّل `publishedAyahs` مرة واحدة عند أول جلب (`!publishedNumbersLoaded.current`)، ويستبعد كلًا من `publishedNumbers` و`seenNumbers` (تُفرغ `seenNumbers` فقط عند إعادة تشغيل التطبيق؛ وإذا استُنفدت الآيات غير المستبعدة تُظهر الشاشة `AyahExhaustedError` دون تصفير تلقائي)، ويحدّث المرجع `publishedNumbers.current` مع نسخة `Set` جديدة في `publishedGlobalNumbers` في كل عملية نشر أو مزامنة.
- `[HomeScreen.js:useEffect]` و`updateAppSettings`: تعيد `reconcileWidgetAndStore` مزامنة المنشورات المعلقة من الويدجت عند التحميل (بالتوازي مع أول جلب `loadAyahs`) وعند عودة `AppState` إلى `'active'`، وتستدعي `dailyAyahReminders.onInAppAyahPublished()` لإعادة مزامنة آية الجدول دون إيقاف تذكيرات اليوم (`pauseForDate` مقتصر على النشر من زر الإشعار). وعند تغيير `homeAyahCount` يتم قص القائمة مع استدعاء `syncAppAyahs` إذا نقص العدد أو إعادة الجلب إذا زاد، بينما تستدعي عند تغير حقول المظهر (`themePreference` أو `themePreset` أو `customAccentColor`) الدالة `dailyAyahReminders.onInAppAyahPublished()` لأنها في التنفيذ الفعلي مجرّد غلاف يعيد تشغيل `syncScheduleInternal` لتحديث لون الإشعار المجدول وآيته دون تفعيل الإيقاف اليومي.
- `[HomeScreen.js:SafeAreaView]` و`App.js`: يتولّى `App.js` تعطيل RTL التلقائي للنظام (`I18nManager.allowRTL(false)`، `forceRTL(false)`، `swapLeftAndRightInRTL(false)`) وتعتمد الشاشتان RTL الصريح مع `writingDirection: 'rtl'` وحماية المساحات الآمنة (`SafeAreaView` و`paddingBottom: insets.bottom + 96` في `HomeScreen.js`).
- `[HomeScreen.js:resolvedThemeMode]` و`loadAyahs`: يسقط وضع `'system'` إلى `'dark'` فقط عند `colorScheme === 'dark'` وإلا إلى `'light'`؛ وفي أخطاء جلب الآيات يُعرض `error.message` لـ `[quranApi.js:AyahExhaustedError]` أو رسالة السقوط `'تعذّر تحميل الآيات'`، بينما يظل رفض `postAyah` يمر إلى `AyahCard` دون تعليم الآية كمنشورة.
- `[SettingsScreen.js:SettingsScreen]`:
  - تعديلات الألوان والسمات تبقى داخل `draftAppearance` للمعاينة الفورية (بما فيها `StatusBar`) ولا تُحفظ إلا عند الضغط على «اعتماد اللون» مع منع التكرار بحارس `savingAppearance || !hasAppearanceChanges`.
  - يقيّد `stepHourSafe` من `[arabicFormat.js:stepHourSafe]` ساعتي بداية ونهاية النشاط لمنع تصادمهما.
  - تقييم تشخيص الصلاحيات في `[SettingsScreen.js:getPermissionPresentation]` يسير بترتيب ثابت: قيد الفحص -> غير مصرّح (`NOT_DETERMINED` للطلب أو `'open-settings'`) -> قناة محجوبة -> جاهز.
  - بطاقة الويدجت حصرية لـ `Platform.OS === 'android'`؛ وزر الرجوع في Android (`BackHandler`) وزر الرأس يعودان من `'history'` إلى `'main'` قبل إغلاق `SettingsScreen`.
  - تُحاط الإجراءات غير المتزامنة (`savingAppearance`، `refreshingWidget`، `sendingTest`، `resumingReminders`) بأقفال تمنع التكرار وتُصفَّر داخل `finally`.

## Side Effects
- `[HomeScreen.js:HomeScreen]`:
  - القراءة والكتابة على `AsyncStorage` عبر `appSettings`، `publishedAyahs`، و`publishedHistory`.
  - طلبات شبكة `HTTP GET` لجلب الآيات عبر `[quranApi.js:fetchRandomAyahs]`.
  - مزامنة واستهلاك وتحديث ويدجت Android الأصلي عبر `[widgetSync.js:widgetSync]`.
  - إدارة دورة حياة التذكيرات اليومية عبر `[dailyAyahReminders.js:dailyAyahReminders]` (`initialize`، `onPublishedAyah`، `syncAppAyahs`، `onInAppAyahPublished`، `dispose`).
  - فتح واجهة إنشاء منشور X عبر `[publishAyah.js:publishAyah]` و`[openXCompose.js:openXCompose]`.
  - الاشتراك في `AppState` (`'change'`)، تشغيل أنميشن شعار التطبيق (`useNativeDriver: true`)، وتحديث شريط الحالة `StatusBar`.
- `[SettingsScreen.js:SettingsScreen]`:
  - حفظ الإعدادات عبر `onUpdateSettings` وتحديث الويدجت عبر `onRefreshWidget` (`HomeScreen.js`).
  - استدعاء عمليات وحدة التذكيرات (`getDiagnostics`، `applyReminderSettings`، `sendTestNotification`، `requestNotificationPermission`، `openSystemNotificationSettings`، `resumeRemindersToday`).
  - تسجيل وإزالة مستمعي `BackHandler` (`'hardwareBackPress'`) و`AppState` (`'change'`)، وتشغيل أنميشن دخول النافذة (`entranceOpacity`، `entranceShift` بـ `useNativeDriver: true`)، وتحديث `StatusBar`.

## Verification
- Run: `npm test`
- ملاحظة: لا توجد ملفات اختبار مباشرة للشاشات تحت `../../../tests/` (يتم التحقق عبر اختبارات المخازن والخدمات والتذكيرات وبناء Expo).
