import { publishAyah } from '../services/publishAyah.js';
import { createDefaultAppSettings } from '../storage/createAppSettingsStore.js';
import { getTheme } from '../theme/colors.js';
import {
  ACTION_CHANGE_AYAH_ID,
  ACTION_PUBLISH_ID,
  ACTIVE_DISPLAYED_ID,
  ALARM_TYPE,
  ANDROID_IMPORTANCE,
  AUTHORIZATION_STATUS,
  EVENT_TYPE,
  FALLBACK_TEST_AYAH,
  HOURLY_TRIGGER_ID,
  NOTIFICATION_TIMEOUT_MS,
  REMINDER_CATEGORY_ID,
  REMINDER_CHANNEL_ID,
  REMINDER_KIND,
  REMINDER_SLOT_PREFIX,
  REPEAT_FREQUENCY,
  TEST_NOTIFICATION_ID,
  TEST_REMINDER_KIND,
  TRIGGER_TYPE,
  buildReminderNotification,
  computeSchedulePlan,
  extractAyahFromNotification,
  getLocalDateKey,
  selectAlternativeAyah,
  selectInitialReminderAyah,
} from './reminderPlanner.js';

const PUBLISH_DEDUP_WINDOW_MS = 5000;
const CHANGE_AYAH_DEDUP_WINDOW_MS = 400;
const FOREGROUND_WAIT_TIMEOUT_MS = 2500;

function isAuthorizedStatus(status) {
  return status === AUTHORIZATION_STATUS.AUTHORIZED
    || status === AUTHORIZATION_STATUS.PROVISIONAL;
}

function isSupportedNotificationKind(kind) {
  return kind === REMINDER_KIND || kind === TEST_REMINDER_KIND;
}

export function createReminderController({
  notifee,
  reminderStore,
  publishedStore,
  historyStore = null,
  settingsStore = null,
  openCompose,
  openSystemSettings = null,
  appState = null,
  platform = { OS: 'android' },
  now = () => Date.now(),
  setTimeoutFn = globalThis.setTimeout,
  clearTimeoutFn = globalThis.clearTimeout,
}) {
  if (!notifee || !reminderStore || !publishedStore || typeof openCompose !== 'function') {
    throw new TypeError('Invalid reminder controller dependencies');
  }

  let operationQueue = Promise.resolve();
  let environmentReady = false;
  let initialized = false;
  let foregroundUnsubscribe = null;
  let appStateSubscription = null;
  const iosDismissTimers = new Map();
  const recentActionTimestamps = new Map();
  const publishedListeners = new Set();

  const enqueue = (task) => {
    const operation = operationQueue.then(task, task);
    operationQueue = operation.catch(() => undefined);
    return operation;
  };

  const clearIosDismissTimer = (notificationId) => {
    if (!notificationId) return;
    const handle = iosDismissTimers.get(notificationId);
    if (handle !== undefined) {
      clearTimeoutFn(handle);
      iosDismissTimers.delete(notificationId);
    }
  };

  const scheduleIosDismissTimer = (notificationId, delayMs = NOTIFICATION_TIMEOUT_MS) => {
    if (platform?.OS !== 'ios' || !notificationId) return;
    clearIosDismissTimer(notificationId);

    const boundedDelay = Math.max(0, delayMs);
    const handle = setTimeoutFn(() => {
      iosDismissTimers.delete(notificationId);
      notifee.cancelDisplayedNotification(notificationId).catch(() => undefined);
    }, boundedDelay);
    iosDismissTimers.set(notificationId, handle);
  };

  const claimActionSignature = (signature, windowMs) => {
    const current = now();
    for (const [key, timestamp] of recentActionTimestamps.entries()) {
      if (current - timestamp > PUBLISH_DEDUP_WINDOW_MS) {
        recentActionTimestamps.delete(key);
      }
    }

    const previous = recentActionTimestamps.get(signature);
    if (previous !== undefined && current - previous < windowMs) {
      return false;
    }

    recentActionTimestamps.set(signature, current);
    return true;
  };

  const safeLoadPublishedNumbers = async () => {
    try {
      return await publishedStore.load();
    } catch {
      return [];
    }
  };

  const safeLoadSettings = async () => {
    if (!settingsStore || typeof settingsStore.load !== 'function') {
      return createDefaultAppSettings();
    }

    try {
      return await settingsStore.load();
    } catch {
      return createDefaultAppSettings();
    }
  };

  const safeLoadReminderState = async () => {
    try {
      return await reminderStore.load();
    } catch {
      return {
        pausedDate: null,
        availableAyahs: [],
        activeAyahGlobalNumber: null,
        nextTriggerAt: null,
      };
    }
  };

  const ensureEnvironment = async () => {
    if (environmentReady) return;

    if (platform?.OS === 'android') {
      await notifee.createChannel({
        id: REMINDER_CHANNEL_ID,
        name: 'تذكير الآيات اليومي',
        description: 'تذكير دوري بآية قرآنية جاهزة للنشر',
        importance: ANDROID_IMPORTANCE.HIGH,
        sound: 'default',
        vibration: true,
      });
    } else if (platform?.OS === 'ios') {
      await notifee.setNotificationCategories([
        {
          id: REMINDER_CATEGORY_ID,
          actions: [
            {
              id: ACTION_PUBLISH_ID,
              title: 'نشر',
              foreground: true,
            },
            {
              id: ACTION_CHANGE_AYAH_ID,
              title: 'تغيير الآية',
              foreground: false,
            },
          ],
        },
      ]);
    }

    environmentReady = true;
  };

  const ensurePermission = async ({ promptIfUndetermined = false } = {}) => {
    const settings = await notifee.getNotificationSettings();
    if (isAuthorizedStatus(settings?.authorizationStatus)) {
      return true;
    }

    if (
      promptIfUndetermined
      && settings?.authorizationStatus === AUTHORIZATION_STATUS.NOT_DETERMINED
    ) {
      const requested = await notifee.requestPermission();
      return isAuthorizedStatus(requested?.authorizationStatus);
    }

    return false;
  };

  const waitForForeground = async () => {
    if (
      !appState
      || appState.currentState === 'active'
      || typeof appState.addEventListener !== 'function'
      || platform?.OS === 'web'
    ) {
      return;
    }

    await new Promise((resolve) => {
      let resolved = false;
      let subscription = null;
      let timer = null;

      const finish = () => {
        if (resolved) return;
        resolved = true;
        if (timer !== null) {
          clearTimeoutFn(timer);
        }
        subscription?.remove?.();
        resolve();
      };

      subscription = appState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
          finish();
        }
      });

      if (appState.currentState === 'active') {
        finish();
        return;
      }

      timer = setTimeoutFn(finish, FOREGROUND_WAIT_TIMEOUT_MS);
    });
  };

  const dismissReminderNotifications = async (extraId) => {
    let displayedIds = [];
    if (typeof notifee.getDisplayedNotifications === 'function') {
      try {
        const displayed = await notifee.getDisplayedNotifications();
        displayedIds = (displayed || [])
          .filter((entry) => entry?.notification?.data?.kind === REMINDER_KIND)
          .map((entry) => entry?.id || entry?.notification?.id)
          .filter(Boolean);
      } catch {
        displayedIds = [];
      }
    }

    const ids = [...new Set([
      ...(extraId && extraId !== TEST_NOTIFICATION_ID ? [extraId] : []),
      HOURLY_TRIGGER_ID,
      ACTIVE_DISPLAYED_ID,
      ...displayedIds,
    ])];

    ids.forEach(clearIosDismissTimer);
    await notifee.cancelDisplayedNotifications(ids);
  };

  const dismissTestNotification = async () => {
    clearIosDismissTimer(TEST_NOTIFICATION_ID);
    if (typeof notifee.cancelDisplayedNotifications === 'function') {
      await notifee.cancelDisplayedNotifications([TEST_NOTIFICATION_ID]);
    } else if (typeof notifee.cancelDisplayedNotification === 'function') {
      await notifee.cancelDisplayedNotification(TEST_NOTIFICATION_ID);
    }
  };

  const cleanupExpiredNotifications = async () => {
    try {
      const displayed = await notifee.getDisplayedNotifications();
      if (!Array.isArray(displayed) || displayed.length === 0) return;

      const currentTime = now();
      for (const entry of displayed) {
        const notification = entry?.notification;
        if (!isSupportedNotificationKind(notification?.data?.kind)) continue;

        const id = entry?.id || notification?.id;
        if (!id) continue;

        const explicitDisplayedAt = Number(notification?.data?.displayedAt);
        const fallbackDate = Number(entry?.date);
        const displayedAt = Number.isFinite(explicitDisplayedAt) && explicitDisplayedAt > 0
          ? explicitDisplayedAt
          : (Number.isFinite(fallbackDate) && fallbackDate > 0 ? fallbackDate : null);

        if (displayedAt === null) continue;

        const elapsed = currentTime - displayedAt;
        if (elapsed >= NOTIFICATION_TIMEOUT_MS) {
          clearIosDismissTimer(id);
          await notifee.cancelDisplayedNotification(id);
        } else if (platform?.OS === 'ios') {
          scheduleIosDismissTimer(id, NOTIFICATION_TIMEOUT_MS - elapsed);
        }
      }
    } catch {
      // Ignore cleanup errors when notification tray cannot be queried.
    }
  };

  const resolveNotificationAccent = (appSettingsSnapshot) => (
    getTheme('light', appSettingsSnapshot).accent
  );

  const applySchedulePlanInternal = async ({ plan, targetAyah, accentColor }) => {
    for (const extraId of plan.extraTriggerIds || []) {
      await notifee.cancelTriggerNotification(extraId);
    }

    if (plan.action === 'schedule' && targetAyah && plan.timestamp !== null) {
      const notification = buildReminderNotification({
        id: HOURLY_TRIGGER_ID,
        ayah: targetAyah,
        scheduleSignature: plan.scheduleSignature,
        accentColor,
      });

      await notifee.createTriggerNotification(notification, {
        type: TRIGGER_TYPE.TIMESTAMP,
        timestamp: plan.timestamp,
        repeatFrequency: REPEAT_FREQUENCY.HOURLY,
        alarmManager: {
          type: ALARM_TYPE.SET_AND_ALLOW_WHILE_IDLE,
        },
      });
    } else if (plan.action === 'schedule-slots' && targetAyah) {
      for (const slotTimestamp of plan.timestamps || []) {
        const notification = buildReminderNotification({
          id: `${REMINDER_SLOT_PREFIX}${slotTimestamp}`,
          ayah: targetAyah,
          scheduleSignature: plan.scheduleSignature,
          accentColor,
        });

        await notifee.createTriggerNotification(notification, {
          type: TRIGGER_TYPE.TIMESTAMP,
          timestamp: slotTimestamp,
          alarmManager: {
            type: ALARM_TYPE.SET_AND_ALLOW_WHILE_IDLE,
          },
        });
      }
    }
  };

  const syncScheduleInternal = async ({ promptIfUndetermined = false } = {}) => {
    await ensureEnvironment();
    const appSettingsSnapshot = await safeLoadSettings();
    let state = await safeLoadReminderState();
    const currentTime = now();
    const todayKey = getLocalDateKey(currentTime);

    if (state.pausedDate && state.pausedDate !== todayKey) {
      state = await reminderStore.clearPause();
    }

    if (!appSettingsSnapshot.remindersEnabled) {
      await notifee.cancelTriggerNotifications();
      if (state.nextTriggerAt !== null) {
        await reminderStore.setScheduleState({ nextTriggerAt: null });
      }
      return {
        scheduled: false,
        action: 'disable',
        pausedToday: state.pausedDate === todayKey,
        timestamp: null,
        targetAyah: null,
      };
    }

    const granted = await ensurePermission({ promptIfUndetermined });
    if (!granted) {
      return { scheduled: false, reason: 'permission-denied' };
    }

    const publishedNumbers = await safeLoadPublishedNumbers();
    const targetAyah = selectInitialReminderAyah({
      availableAyahs: state.availableAyahs,
      publishedNumbers,
    });

    const existingTriggers = await notifee.getTriggerNotifications();
    const plan = computeSchedulePlan({
      nowMs: currentTime,
      pausedDate: state.pausedDate,
      existingTriggers,
      targetAyah,
      settings: appSettingsSnapshot,
    });

    await applySchedulePlanInternal({
      plan,
      targetAyah,
      accentColor: resolveNotificationAccent(appSettingsSnapshot),
    });

    if ((plan.action === 'schedule' || plan.action === 'schedule-slots') && targetAyah) {
      await reminderStore.setScheduleState({
        nextTriggerAt: plan.timestamp,
        activeAyahGlobalNumber: targetAyah.globalNumber,
      });
    } else if (
      plan.action === 'keep'
      && plan.timestamp !== null
      && state.nextTriggerAt !== plan.timestamp
    ) {
      await reminderStore.setScheduleState({ nextTriggerAt: plan.timestamp });
    }

    return {
      scheduled: plan.action !== 'noop' && plan.action !== 'disable',
      action: plan.action,
      pausedToday: plan.pausedToday,
      timestamp: plan.timestamp,
      targetAyah,
    };
  };

  const selectTestAyah = (state, publishedNumbers) => (
    selectInitialReminderAyah({
      availableAyahs: state.availableAyahs,
      publishedNumbers,
    }) || FALLBACK_TEST_AYAH
  );

  const handleChangeAyahInternal = async (notification) => {
    const isTest = notification?.data?.kind === TEST_REMINDER_KIND;
    const state = await safeLoadReminderState();
    const currentAyah = extractAyahFromNotification(notification, state.availableAyahs);
    const previousGlobalNumber = currentAyah?.globalNumber
      ?? (isTest ? null : state.activeAyahGlobalNumber);
    const signature = `change:${isTest ? 'test' : 'daily'}:${notification?.id || 'unknown'}:${previousGlobalNumber ?? 'none'}`;

    if (!claimActionSignature(signature, CHANGE_AYAH_DEDUP_WINDOW_MS)) {
      return { replaced: false, reason: 'deduplicated' };
    }

    await ensureEnvironment();
    if (isTest) {
      await dismissTestNotification();
    } else {
      await dismissReminderNotifications(notification?.id);
    }

    const publishedNumbers = await safeLoadPublishedNumbers();
    let nextAyah = selectAlternativeAyah({
      availableAyahs: state.availableAyahs,
      publishedNumbers,
      previousGlobalNumber,
    });

    if (isTest && (!nextAyah || (nextAyah.globalNumber === previousGlobalNumber && FALLBACK_TEST_AYAH.globalNumber !== previousGlobalNumber))) {
      nextAyah = previousGlobalNumber === FALLBACK_TEST_AYAH.globalNumber
        ? (state.availableAyahs[0] || FALLBACK_TEST_AYAH)
        : FALLBACK_TEST_AYAH;
    }

    if (!nextAyah) {
      return { replaced: false, reason: 'no-ayah-available' };
    }

    const appSettingsSnapshot = await safeLoadSettings();
    const targetId = isTest ? TEST_NOTIFICATION_ID : ACTIVE_DISPLAYED_ID;
    const replacementNotification = buildReminderNotification({
      id: targetId,
      kind: isTest ? TEST_REMINDER_KIND : REMINDER_KIND,
      ayah: nextAyah,
      displayedAtMs: now(),
      isTest,
      accentColor: resolveNotificationAccent(appSettingsSnapshot),
    });

    await notifee.displayNotification(replacementNotification);
    if (!isTest) {
      await reminderStore.setActiveAyah(nextAyah.globalNumber);
    }
    scheduleIosDismissTimer(targetId, NOTIFICATION_TIMEOUT_MS);

    return {
      replaced: true,
      isTest,
      ayah: nextAyah,
    };
  };

  const handlePublishInternal = async (notification) => {
    const isTest = notification?.data?.kind === TEST_REMINDER_KIND;
    const state = await safeLoadReminderState();
    const publishedNumbersBefore = await safeLoadPublishedNumbers();
    const ayah = extractAyahFromNotification(notification, state.availableAyahs)
      || (isTest ? selectTestAyah(state, publishedNumbersBefore) : selectInitialReminderAyah({
        availableAyahs: state.availableAyahs,
        publishedNumbers: publishedNumbersBefore,
      }));

    if (!ayah) {
      return { published: false, reason: 'no-ayah-available' };
    }

    const signature = `publish:${isTest ? 'test' : 'daily'}:${notification?.id || 'unknown'}:${ayah.globalNumber}`;
    if (!claimActionSignature(signature, PUBLISH_DEDUP_WINDOW_MS)) {
      return { published: false, reason: 'deduplicated' };
    }

    if (isTest) {
      await dismissTestNotification();
      try {
        await waitForForeground();
        await openCompose(ayah.tweetText);
      } catch (error) {
        recentActionTimestamps.delete(signature);
        throw error;
      }

      return {
        published: true,
        isTest: true,
        ayah,
      };
    }

    await dismissReminderNotifications(notification?.id);

    try {
      await publishAyah({
        ayah,
        store: publishedStore,
        historyStore,
        openCompose: async (tweetText) => {
          await waitForForeground();
          await openCompose(tweetText);
        },
      });
    } catch (error) {
      recentActionTimestamps.delete(signature);
      throw error;
    }

    const currentTime = now();
    const todayKey = getLocalDateKey(currentTime);
    const appSettingsSnapshot = await safeLoadSettings();

    await notifee.cancelTriggerNotifications();

    const publishedNumbersAfter = await safeLoadPublishedNumbers();
    const tomorrowAyah = selectInitialReminderAyah({
      availableAyahs: state.availableAyahs,
      publishedNumbers: publishedNumbersAfter,
    });

    const tomorrowPlan = computeSchedulePlan({
      nowMs: currentTime,
      pausedDate: todayKey,
      existingTriggers: [],
      targetAyah: tomorrowAyah,
      settings: appSettingsSnapshot,
    });

    await reminderStore.pauseForDate(
      todayKey,
      tomorrowPlan.timestamp,
      tomorrowAyah?.globalNumber ?? null
    );

    if (tomorrowAyah && appSettingsSnapshot.remindersEnabled) {
      await ensureEnvironment();
      const granted = await ensurePermission({ promptIfUndetermined: false });
      if (granted) {
        await applySchedulePlanInternal({
          plan: tomorrowPlan,
          targetAyah: tomorrowAyah,
          accentColor: resolveNotificationAccent(appSettingsSnapshot),
        });
      }
    }

    publishedListeners.forEach((listener) => {
      try {
        listener(ayah);
      } catch {
        // Isolate subscriber errors.
      }
    });

    return {
      published: true,
      ayah,
      pausedDate: todayKey,
      nextTriggerAt: tomorrowPlan.timestamp,
      tomorrowAyah,
    };
  };

  const processNotificationEvent = async (event) => {
    const type = event?.type;
    const detail = event?.detail;
    const notification = detail?.notification;
    const kind = notification?.data?.kind;

    if (!notification || !isSupportedNotificationKind(kind)) {
      return { handled: false };
    }

    if (type === EVENT_TYPE.DELIVERED) {
      scheduleIosDismissTimer(notification.id, NOTIFICATION_TIMEOUT_MS);
      if (kind === REMINDER_KIND) {
        const deliveredGlobalNumber = Number(notification?.data?.ayahGlobalNumber);
        if (Number.isInteger(deliveredGlobalNumber)) {
          await reminderStore.setActiveAyah(deliveredGlobalNumber);
        }

        const appSettingsSnapshot = await safeLoadSettings();
        if (
          appSettingsSnapshot.remindersEnabled
          && (appSettingsSnapshot.reminderIntervalHours > 1 || appSettingsSnapshot.activeHoursEnabled)
        ) {
          await syncScheduleInternal({ promptIfUndetermined: false });
        }
      }
      return { handled: true };
    }

    if (type === EVENT_TYPE.DISMISSED) {
      clearIosDismissTimer(notification.id);
      return { handled: true };
    }

    if (type === EVENT_TYPE.ACTION_PRESS) {
      const actionId = detail?.pressAction?.id;
      if (actionId === ACTION_CHANGE_AYAH_ID) {
        return handleChangeAyahInternal(notification);
      }
      if (actionId === ACTION_PUBLISH_ID) {
        return handlePublishInternal(notification);
      }
    }

    return { handled: false };
  };

  const handleNotificationEvent = (event) => {
    const type = event?.type;
    const notification = event?.detail?.notification;

    if (!notification || !isSupportedNotificationKind(notification?.data?.kind)) {
      return Promise.resolve({ handled: false });
    }

    if (type === EVENT_TYPE.DISMISSED) {
      clearIosDismissTimer(notification.id);
      return Promise.resolve({ handled: true });
    }

    return enqueue(() => processNotificationEvent(event));
  };

  const initialize = async () => {
    if (!initialized) {
      initialized = true;

      if (typeof notifee.onForegroundEvent === 'function') {
        foregroundUnsubscribe = notifee.onForegroundEvent((event) => {
          handleNotificationEvent(event).catch(() => undefined);
        });
      }

      if (appState && typeof appState.addEventListener === 'function') {
        appStateSubscription = appState.addEventListener('change', (nextState) => {
          if (nextState === 'active') {
            enqueue(async () => {
              await cleanupExpiredNotifications();
              await syncScheduleInternal({ promptIfUndetermined: false });
            }).catch(() => undefined);
          }
        });
      }
    }

    await enqueue(async () => {
      await ensureEnvironment();
      await ensurePermission({ promptIfUndetermined: true });
      await cleanupExpiredNotifications();

      if (typeof notifee.getInitialNotification === 'function') {
        const initialNotification = await notifee.getInitialNotification();
        if (initialNotification?.notification && initialNotification?.pressAction) {
          await processNotificationEvent({
            type: EVENT_TYPE.ACTION_PRESS,
            detail: initialNotification,
          });
        }
      }

      await syncScheduleInternal({ promptIfUndetermined: false });
    });
  };

  const syncAppAyahs = (ayahs) => enqueue(async () => {
    await reminderStore.saveAvailableAyahs(ayahs);
    return syncScheduleInternal({ promptIfUndetermined: false });
  });

  const onInAppAyahPublished = () => enqueue(async () => (
    syncScheduleInternal({ promptIfUndetermined: false })
  ));

  const applyReminderSettings = (partialSettings) => enqueue(async () => {
    if (settingsStore && typeof settingsStore.updateSettings === 'function') {
      await settingsStore.updateSettings(partialSettings);
    }
    return syncScheduleInternal({ promptIfUndetermined: false });
  });

  const resumeRemindersToday = () => enqueue(async () => {
    await reminderStore.clearPause();
    return syncScheduleInternal({ promptIfUndetermined: true });
  });

  const sendTestNotification = () => enqueue(async () => {
    await ensureEnvironment();
    const granted = await ensurePermission({ promptIfUndetermined: true });
    if (!granted) {
      return { sent: false, reason: 'permission-denied' };
    }

    if (platform?.OS === 'android' && typeof notifee.getChannel === 'function') {
      const channel = await notifee.getChannel(REMINDER_CHANNEL_ID).catch(() => null);
      if (channel?.blocked) {
        return { sent: false, reason: 'channel-blocked' };
      }
    }

    const state = await safeLoadReminderState();
    const publishedNumbers = await safeLoadPublishedNumbers();
    const appSettingsSnapshot = await safeLoadSettings();
    const testAyah = selectTestAyah(state, publishedNumbers);

    await dismissTestNotification();

    const notification = buildReminderNotification({
      id: TEST_NOTIFICATION_ID,
      kind: TEST_REMINDER_KIND,
      ayah: testAyah,
      displayedAtMs: now(),
      isTest: true,
      accentColor: resolveNotificationAccent(appSettingsSnapshot),
    });

    await notifee.displayNotification(notification);
    scheduleIosDismissTimer(TEST_NOTIFICATION_ID, NOTIFICATION_TIMEOUT_MS);

    return {
      sent: true,
      ayah: testAyah,
    };
  });

  const getDiagnostics = () => enqueue(async () => {
    await ensureEnvironment();
    const settingsSnapshot = await notifee.getNotificationSettings();
    const channel = platform?.OS === 'android' && typeof notifee.getChannel === 'function'
      ? await notifee.getChannel(REMINDER_CHANNEL_ID).catch(() => null)
      : null;
    const reminder = await safeLoadReminderState();
    const appSettingsSnapshot = await safeLoadSettings();
    const currentTime = now();
    const todayKey = getLocalDateKey(currentTime);
    const pausedToday = reminder.pausedDate === todayKey;
    const triggers = typeof notifee.getTriggerNotifications === 'function'
      ? await notifee.getTriggerNotifications().catch(() => [])
      : [];

    const authorizationStatus = settingsSnapshot?.authorizationStatus ?? AUTHORIZATION_STATUS.NOT_DETERMINED;
    const authorized = isAuthorizedStatus(authorizationStatus);

    return {
      platform: platform?.OS || 'android',
      authorizationStatus,
      authorized,
      channelBlocked: Boolean(channel?.blocked),
      remindersEnabled: appSettingsSnapshot.remindersEnabled,
      pausedToday,
      pausedDate: pausedToday ? reminder.pausedDate : null,
      nextTriggerAt: appSettingsSnapshot.remindersEnabled ? reminder.nextTriggerAt : null,
      scheduledTriggerCount: Array.isArray(triggers) ? triggers.length : 0,
      settings: appSettingsSnapshot,
    };
  });

  const requestNotificationPermission = () => enqueue(async () => {
    await ensureEnvironment();
    if (typeof notifee.requestPermission === 'function') {
      const result = await notifee.requestPermission();
      const granted = isAuthorizedStatus(result?.authorizationStatus);
      if (granted) {
        await syncScheduleInternal({ promptIfUndetermined: false });
      }
      return {
        granted,
        authorizationStatus: result?.authorizationStatus ?? AUTHORIZATION_STATUS.DENIED,
      };
    }

    return {
      granted: false,
      authorizationStatus: AUTHORIZATION_STATUS.DENIED,
    };
  });

  const openSystemNotificationSettings = async () => {
    if (platform?.OS === 'android') {
      const channel = typeof notifee.getChannel === 'function'
        ? await notifee.getChannel(REMINDER_CHANNEL_ID).catch(() => null)
        : null;
      if (typeof notifee.openNotificationSettings === 'function') {
        await notifee.openNotificationSettings(
          channel?.blocked ? REMINDER_CHANNEL_ID : undefined
        );
        return true;
      }
    }

    if (typeof openSystemSettings === 'function') {
      await openSystemSettings();
      return true;
    }

    return false;
  };

  const onPublishedAyah = (listener) => {
    if (typeof listener !== 'function') {
      throw new TypeError('Published listener must be a function');
    }

    publishedListeners.add(listener);
    return () => {
      publishedListeners.delete(listener);
    };
  };

  const dispose = () => {
    foregroundUnsubscribe?.();
    foregroundUnsubscribe = null;
    appStateSubscription?.remove?.();
    appStateSubscription = null;
    for (const timer of iosDismissTimers.values()) {
      clearTimeoutFn(timer);
    }
    iosDismissTimers.clear();
    initialized = false;
  };

  return {
    initialize,
    syncAppAyahs,
    onInAppAyahPublished,
    applyReminderSettings,
    resumeRemindersToday,
    sendTestNotification,
    getDiagnostics,
    requestNotificationPermission,
    openSystemNotificationSettings,
    onPublishedAyah,
    handleNotificationEvent,
    cleanupExpiredNotifications,
    dispose,
  };
}
