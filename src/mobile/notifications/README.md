# `src/mobile/notifications`

## Overview
تدير حزمة `src/mobile/notifications` نظام التذكير اليومي بالآيات عبر `react-native-notify-kit` (Notifee)، بدءًا من التخطيط النقي لجداول الإشعارات وإدارة نافذة الساعات النشطة (`reminderPlanner.js`)، مرورًا بوحدة التحكم المركزية ذات الطابور التسلسلي (`createReminderController.js`)، وصولًا إلى نسخة الـ Singleton المربوطة بتخزين التطبيق (`dailyAyahReminders.js`) وتسجيل معالج الأحداث في الخلفية (`registerBackgroundHandler.js`).

## Interface
### `reminderPlanner.js`
وحدة منطق نقي تستورد `[createAppSettingsStore.js:createDefaultAppSettings]` و`[createReminderStateStore.js:normalizeAyahSnapshot]` من [../storage/README.md](../storage/README.md):
- الثوابت الزمنية والمُعرّفات: `[reminderPlanner.js:HOURLY_INTERVAL_MS]` (`3600000` مللي ثانية)، `[reminderPlanner.js:NOTIFICATION_TIMEOUT_MS]` (`60000`)، `[reminderPlanner.js:SCHEDULE_DRIFT_TOLERANCE_MS]` (`60000`)، `[reminderPlanner.js:HOURLY_TRIGGER_ID]` (`'balaghu-hourly-reminder'`)، `[reminderPlanner.js:ACTIVE_DISPLAYED_ID]` (`'balaghu-active-ayah'`)، `[reminderPlanner.js:TEST_NOTIFICATION_ID]` (`'balaghu-test-reminder'`)، `[reminderPlanner.js:REMINDER_SLOT_PREFIX]` (`'balaghu-reminder-slot-'`)، `[reminderPlanner.js:MAX_SCHEDULED_SLOTS]` (`32`)، `[reminderPlanner.js:MIN_SLOT_HORIZON_TO_KEEP]` (`16`).
- ثوابت القناة والتصنيف والإجراءات: `[reminderPlanner.js:REMINDER_CHANNEL_ID]` (`'balaghu-daily-ayah'`)، `[reminderPlanner.js:REMINDER_CATEGORY_ID]` (`'BALAGHU_AYAH_REMINDER'`)، `[reminderPlanner.js:ACTION_PUBLISH_ID]` (`'publish'`)، `[reminderPlanner.js:ACTION_CHANGE_AYAH_ID]` (`'change-ayah'`)، `[reminderPlanner.js:REMINDER_KIND]` (`'daily-ayah-reminder'`)، `[reminderPlanner.js:TEST_REMINDER_KIND]` (`'test-ayah-reminder'`)، `[reminderPlanner.js:REMINDER_PAYLOAD_VERSION]` (`'1'`)، `[reminderPlanner.js:NOTIFICATION_SMALL_ICON]` (`'notification_ayah'`)، `[reminderPlanner.js:FALLBACK_TEST_AYAH]` (آية الفاتحة `1:1`).
- ثوابت التعداد المتوافقة مع Notifee: `[reminderPlanner.js:EVENT_TYPE]` (`DISMISSED: 0`, `PRESS: 1`, `ACTION_PRESS: 2`, `DELIVERED: 3`)، `[reminderPlanner.js:AUTHORIZATION_STATUS]` (`NOT_DETERMINED: -1`, `DENIED: 0`, `AUTHORIZED: 1`, `PROVISIONAL: 2`)، `[reminderPlanner.js:TRIGGER_TYPE]` (`TIMESTAMP: 0`)، `[reminderPlanner.js:REPEAT_FREQUENCY]` (`HOURLY: 0`)، `[reminderPlanner.js:ALARM_TYPE]` (`SET_AND_ALLOW_WHILE_IDLE: 1`، منبّه غير دقيق لأن صلاحية `SCHEDULE_EXACT_ALARM` محجوبة)، `[reminderPlanner.js:ANDROID_IMPORTANCE]` (`HIGH: 4`)، `[reminderPlanner.js:ANDROID_STYLE]` (`BIGTEXT: 1`).
- دوال التوقيت والاختيار وبناء الحمولة: `[reminderPlanner.js:getLocalDateKey]`، `[reminderPlanner.js:getStartOfNextLocalDayMs]`، `[reminderPlanner.js:isReminderPausedToday]`، `[reminderPlanner.js:selectInitialReminderAyah]`، `[reminderPlanner.js:selectAlternativeAyah]`، `[reminderPlanner.js:extractAyahFromNotification]`، `[reminderPlanner.js:isMinuteInActiveWindow]`، `[reminderPlanner.js:advanceToActiveWindow]`، `[reminderPlanner.js:buildScheduleSignature]`، `[reminderPlanner.js:computeScheduleSlots]`، `[reminderPlanner.js:buildReminderNotification]`، `[reminderPlanner.js:computeSchedulePlan]`.

### `createReminderController.js`
مصنع وحدة التحكم القابل للاختبار؛ يستورد `[publishAyah.js:publishAyah]` من [../services/README.md](../services/README.md)، و`[createAppSettingsStore.js:createDefaultAppSettings]` من [../storage/README.md](../storage/README.md)، و`[colors.js:getTheme]` من [../theme/README.md](../theme/README.md)، وثوابت ودوالّ `reminderPlanner.js`:
- `[createReminderController.js:createReminderController]`: يقبل `{ notifee, reminderStore, publishedStore, historyStore = null, settingsStore = null, openCompose, openSystemSettings = null, appState = null, platform = { OS: 'android' }, now, setTimeoutFn, clearTimeoutFn }` ويعيد واجهة التحكم:
  - التهيئة ودورة الحياة:
    - `[createReminderController.js:initialize]`: تهيئ القناة/التصنيف، وتطلب الإذن إذا كان غير محدد، وتنظّف الإشعارات المنتهية، وتنفّذ `notifee.getInitialNotification()` لمعالجة الإقلاع البارد عند الضغط على زر إجراء، ثم تجدول التذكير.
    - `[createReminderController.js:dispose]` و`[createReminderController.js:cleanupExpiredNotifications]`: تفك الاشتراكات وتلغي مؤقّتات iOS أو تنظّف الإشعارات المعروضة التي تجاوزت `60000` مللي ثانية.
  - مزامنة الآيات والإعدادات:
    - `[createReminderController.js:syncAppAyahs]`: تحفظ مصفوفة `ayahs` في `reminderStore` ثم تشغّل `syncScheduleInternal({ promptIfUndetermined: false })`.
    - `[createReminderController.js:onInAppAyahPublished]`: تعيد تشغيل `syncScheduleInternal({ promptIfUndetermined: false })` لتدوير الآية المجدولة (أو تحديث لون التمييز `accentColor` عند استدعائها من `HomeScreen` بعد تغيير الثيم) **دون** تفعيل الإيقاف اليومي (`pauseForDate`).
    - `[createReminderController.js:applyReminderSettings]`: تحدّث `settingsStore` بالجزئية `partialSettings` ثم تعيد بناء الجدول عبر `syncScheduleInternal`.
    - `[createReminderController.js:resumeRemindersToday]`: تستدعي `reminderStore.clearPause()` وتعيد الجدولة مع السماح بطلب الإذن.
  - الاختبار والتشخيص والصلاحيات:
    - `[createReminderController.js:sendTestNotification]`: تعرض إشعارًا تجريبيًا بالمعرّف `TEST_NOTIFICATION_ID` (تستخدم `selectTestAyah` أو `FALLBACK_TEST_AYAH`) وتعيد `{ sent, ayah?, reason? }`.
    - `[createReminderController.js:getDiagnostics]`: تعيد لقطة تشخيص `{ platform, authorizationStatus, authorized, channelBlocked, remindersEnabled, pausedToday, pausedDate, nextTriggerAt, scheduledTriggerCount, settings }`.
    - `[createReminderController.js:requestNotificationPermission]` (`{ granted, authorizationStatus }`)، و`[createReminderController.js:openSystemNotificationSettings]` (`boolean`).
  - الأحداث والاشتراكات:
    - `[createReminderController.js:handleNotificationEvent]`: تستقبل كائن حدث Notifee `{ type, detail }` وتنفّذ مسارات `DELIVERED` (تعيين `activeAyahGlobalNumber`، جدولة مؤقّت إغلاق iOS، وإعادة تعبئة `slot-horizon` عند اللزوم)، و`DISMISSED` (مسح مؤقّت iOS)، و`ACTION_PRESS` (`ACTION_CHANGE_AYAH_ID` يستبدل الإشعار المعروض بـ `ACTIVE_DISPLAYED_ID` دون إلغاء الجدول الدوري ويحدّث `activeAyahGlobalNumber`، بينما `ACTION_PUBLISH_ID` ينتظر الواجهة ثم ينفّذ `publishAyah` ويلغي جدولة اليوم ويحفظ `pauseForDate` ويجدول الغد)، أما `EVENT_TYPE.PRESS` فيعيد `{ handled: false }` ويعتمد على `launchActivity: 'default'` لفتح التطبيق.
    - `[createReminderController.js:onPublishedAyah]`: تسجل مستمعًا يُستدعى بعد نجاح النشر من زر الإشعار اليومي فقط وتعيد دالة إلغاء الاشتراك.

### السلوك على منصة الويب (`Web`)
توفّر حزمة `react-native-notify-kit` وحدة ويب مدمجة (`NotifeeNativeModule.web.ts` / `NotifeeApiModule.ts`) تُرجع كائنًا فارغًا للوحدة الأصلية ومصفوفات فارغة لـ `getTriggerNotifications` / `getDisplayedNotifications`، وحالة `NOT_DETERMINED` في `getNotificationSettings` و`requestPermission`؛ لذا يعمل تسجيل `registerBackgroundNotificationHandler()` في `index.js` وتهيئة `dailyAyahReminders.initialize()` في `HomeScreen.js` بأمان دون أخطاء مع رجوع `{ scheduled: false, reason: 'permission-denied' }`.

### `dailyAyahReminders.js` و`registerBackgroundHandler.js`
- `[dailyAyahReminders.js:dailyAyahReminders]`: نسخة Singleton من `[createReminderController.js:createReminderController]` مربوطة بـ `react-native-notify-kit`، والمخازن الأربعة في [../storage/README.md](../storage/README.md) (`appSettings`، `publishedAyahs`، `publishedHistory`، `reminderState`)، و`[openXCompose.js:openXCompose]` من [../utils/README.md](../utils/README.md)، و`Linking.openSettings`، و`AppState`، و`Platform`.
- `[registerBackgroundHandler.js:registerBackgroundNotificationHandler]`: دالة مسجِّلة لـ `notifee.onBackgroundEvent` تحوّل أحداث الخلفية إلى `[dailyAyahReminders.js:dailyAyahReminders].handleNotificationEvent(event)`.

### المستدعون (Callers)
- `index.js`: يستدعي `[registerBackgroundHandler.js:registerBackgroundNotificationHandler]()` عند تحميل الحزمة قبل `registerRootComponent(App)` (ولا تستورد `App.js` أي ملف من `notifications/` مباشرة).
- `src/mobile/screens/HomeScreen.js`: تستورد `[dailyAyahReminders.js:dailyAyahReminders]` وتستدعي `initialize`، `onPublishedAyah`، `syncAppAyahs`، `onInAppAyahPublished`، و`dispose`، وتمرّرها عبر `reminderController` إلى `SettingsScreen`.
- `src/mobile/screens/SettingsScreen.js`: تستورد `[reminderPlanner.js:AUTHORIZATION_STATUS]` وتستدعي عبر `reminderController` الدوالّ `getDiagnostics`، `applyReminderSettings`، `sendTestNotification`، `requestNotificationPermission`، `openSystemNotificationSettings`، و`resumeRemindersToday`.

## Invariants
- `[createReminderController.js:createReminderController]` و`onPublishedAyah`: يتحقق المصنع من وجود `notifee` و`reminderStore` و`publishedStore` ودالة `openCompose` (`TypeError('Invalid reminder controller dependencies')`)، وتتحقق `onPublishedAyah` من أن المستمع دالة (`TypeError('Published listener must be a function')`).
- `[createReminderController.js:enqueue]`: تُسلسَل جميع عمليات وحدة التحكم في طابور `operationQueue` بنظام FIFO مع عزل الأخطاء (`operation.catch(() => undefined)`) لمنع انسداد العمليات اللاحقة؛ كما يُحاط استدعاء مشتركي `publishedListeners` بـ `try/catch`.
- `[createReminderController.js:initialize]` و`[registerBackgroundHandler.js:registerBackgroundNotificationHandler]`: حراسة التكرار تضمن تسجيل مستمعي الخلفية والأمامية و`AppState` والقناة/التصنيف مرة واحدة فقط (وتُعاد التهيئة فقط بعد `dispose()`).
- `[createReminderController.js:isSupportedNotificationKind]` و`claimActionSignature`: يقتصر التعامل على نوعي `REMINDER_KIND` و`TEST_REMINDER_KIND`؛ وتُمنع النقرات المكررة خلال نافذة `400` مللي ثانية (`CHANGE_AYAH_DEDUP_WINDOW_MS`) لتغيير الآية و`5000` مللي ثانية (`PUBLISH_DEDUP_WINDOW_MS`) للنشر، مع التراجع عن بصمة النشر إذا فشل `openCompose` أو `publishAyah`.
- `[createReminderController.js:handlePublishInternal]` و`syncScheduleInternal`:
  - الإشعار التجريبي (`TEST_REMINDER_KIND`) معزول تمامًا ولا يعدّل مخازن النشر أو التذكير أو المواعيد المجدولة أو `publishedListeners`.
  - نشر التذكير اليومي يلغي المواعيد النشطة فقط بعد نجاح `publishAyah`، ويحفظ `pauseForDate` لليوم مع جدولة الغد إذا كانت التذكيرات مفعّلة ومصرّحًا بها.
  - تنتهي صلاحية الإيقاف المؤقت تلقائيًا عند تغير اليوم المحلي (`state.pausedDate !== getLocalDateKey(now())`).
  - عند تعطيل التذكيرات (`!remindersEnabled`) تُلغى كل التنبيهات المجدولة ويُضبط `nextTriggerAt: null`.
- `[reminderPlanner.js:computeSchedulePlan]` و`computeScheduleSlots` و`isMinuteInActiveWindow`:
  - عند تفعيل الفاصل `> 1` ساعة أو ساعات النشاط يُستخدم نمط `'slot-horizon'` لجدولة حتى `32` شريحة (`MAX_SCHEDULED_SLOTS`) مع الاحتفاظ بها ما دام المتبقي `>= 16` شريحة (`MIN_SLOT_HORIZON_TO_KEEP`) ولم يتجاوز الانحراف `60000` مللي ثانية؛ وعند التوصيل (`DELIVERED`) في هذا النمط يُعاد ضبط الأفق تلقائيًا.
  - في وضع الساعات النشطة: إذا تساوى `startHour === endHour` فتُعد نافذة نصف مفتوحة مدتها ساعة `[startMin, startMin + 60)`؛ وإذا `startHour < endHour` فنطاق مغلق `[startMin, endMin]`؛ وإذا `startHour > endHour` فتلتف عبر منتصف الليل (`minutesOfDay >= startMin || minutesOfDay <= endMin`).
- `[createReminderController.js:cleanupExpiredNotifications]` و`scheduleIosDismissTimer` و`waitForForeground`: تنتهي صلاحية الإشعارات المعروضة بعد `60000` مللي ثانية (`NOTIFICATION_TIMEOUT_MS`)؛ وعلى iOS تُلغى مؤقّتات الإخفاء فور حدوث `DISMISSED`؛ وقبل فتح X عند النشر تنتظر `waitForForeground` انتقال `AppState` إلى `'active'` بمهلة قصوى `2500` مللي ثانية (`FOREGROUND_WAIT_TIMEOUT_MS`) باستثناء منصة الويب.
- `[reminderPlanner.js:selectInitialReminderAyah]`, `[reminderPlanner.js:selectAlternativeAyah]`, و`buildReminderNotification`: تختار `selectInitialReminderAyah` أول آية غير منشورة من `availableAyahs` أو تسقط إلى `valid[0]` إذا نُشرت كل الآيات المتاحة (وإذا كانت `availableAyahs` فارغة تمامًا يُرجع `computeSchedulePlan` الإجراء `'noop'` دون انهيار)؛ بينما يدور `selectAlternativeAyah` دوريًا دون تكرار الآية السابقة إلا إذا كانت الوحيدة المتاحة. ويسقط الإشعار التجريبي فقط إلى `[reminderPlanner.js:FALLBACK_TEST_AYAH]` عند عدم توفر آيات، بينما ترمي `buildReminderNotification` خطأ `TypeError` إذا كانت لقطة الآية غير صالحة.

## Side Effects
- القراءة والكتابة على `AsyncStorage` عبر مخازن [../storage/README.md](../storage/README.md) (`appSettings`، `publishedAyahs`، `publishedHistory`، `reminderState`) بما يشمل حفظ الآيات المتاحة، تعيين الآية النشطة، جدولة/إيقاف التذكير اليومي، وتحديث سجل النشر عند إجراء النشر (ولا تجلب هذه الحزمة آيات من الشبكة مباشرة، بل تستقبلها من `HomeScreen.js` عبر `syncAppAyahs`).
- تفاعل `react-native-notify-kit` (Notifee): إنشاء قناة أندرويد `'balaghu-daily-ayah'` (`HIGH`)، تسجيل تصنيف iOS `'BALAGHU_AYAH_REMINDER'`، طلب الصلاحيات وفحص إعدادات القناة، جدولة/إلغاء منبهات `TRIGGER_TYPE.TIMESTAMP` (`SET_AND_ALLOW_WHILE_IDLE`)، عرض/إلغاء الإشعارات (`ACTIVE_DISPLAYED_ID` و`TEST_NOTIFICATION_ID`)، والاشتراك في أحداث الخلفية والأمامية.
- التفاعل مع النظام والتطبيق الخارجي: الاشتراك في `AppState`، فتح إعدادات إشعارات النظام/المنبهات الدقيقة، وفتح واجهة إنشاء منشور في X عبر `openXCompose` (`Linking.openURL`).
- إدارة مؤقّتات في الذاكرة (`iosDismissTimers`، مهلة `waitForForeground`) ومجموعة مشتركي `publishedListeners` وخريطة منع التكرار `recentActionTimestamps`.

## Verification
- Run: `npm test`
- ملفات الاختبار المرتبطة: `../../../tests/reminderPlanner.test.js`، `../../../tests/reminderController.test.js`
