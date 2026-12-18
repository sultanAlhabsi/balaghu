import assert from 'node:assert/strict';
import test from 'node:test';
import { createReminderController } from '../src/mobile/notifications/createReminderController.js';
import {
  ACTION_CHANGE_AYAH_ID,
  ALARM_TYPE,
  ACTION_PUBLISH_ID,
  ACTIVE_DISPLAYED_ID,
  EVENT_TYPE,
  HOURLY_INTERVAL_MS,
  HOURLY_TRIGGER_ID,
  NOTIFICATION_TIMEOUT_MS,
  REMINDER_SLOT_PREFIX,
  REPEAT_FREQUENCY,
  TEST_NOTIFICATION_ID,
  TEST_REMINDER_KIND,
} from '../src/mobile/notifications/reminderPlanner.js';
import { createAppSettingsStore } from '../src/mobile/storage/createAppSettingsStore.js';
import { createPublishedAyahsStore } from '../src/mobile/storage/createPublishedAyahsStore.js';
import { createPublishedHistoryStore } from '../src/mobile/storage/createPublishedHistoryStore.js';
import { createReminderStateStore } from '../src/mobile/storage/createReminderStateStore.js';

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));

  return {
    async getItem(key) {
      return values.get(key) ?? null;
    },
    async setItem(key, value) {
      values.set(key, value);
    },
  };
}

function createFakeTimers(clock) {
  let nextId = 1;
  const tasks = new Map();

  return {
    setTimeoutFn(callback, delay) {
      const id = nextId;
      nextId += 1;
      tasks.set(id, {
        runAt: clock.now() + delay,
        callback,
      });
      return id;
    },
    clearTimeoutFn(id) {
      tasks.delete(id);
    },
    flushDue() {
      const current = clock.now();
      for (const [id, task] of [...tasks.entries()]) {
        if (task.runAt <= current) {
          tasks.delete(id);
          task.callback();
        }
      }
    },
    count() {
      return tasks.size;
    },
  };
}

function createFakeAppState(initial = 'active') {
  const listeners = new Set();

  return {
    currentState: initial,
    addEventListener(eventName, handler) {
      if (eventName === 'change') {
        listeners.add(handler);
      }
      return {
        remove() {
          listeners.delete(handler);
        },
      };
    },
    setState(nextState) {
      this.currentState = nextState;
      for (const handler of [...listeners]) {
        handler(nextState);
      }
    },
  };
}

function createFakeNotifee(clock) {
  let authorizationStatus = 1;
  let alarmSetting = 1;
  let channelBlocked = false;
  const openedNotificationSettings = [];
  let openedAlarmSettingsCount = 0;
  const triggers = new Map();
  const displayed = new Map();
  const foregroundListeners = new Set();
  const channels = [];
  const categories = [];

  return {
    channels,
    categories,
    openedNotificationSettings,
    getOpenedAlarmSettingsCount() {
      return openedAlarmSettingsCount;
    },
    setAuthorizationStatus(status) {
      authorizationStatus = status;
    },
    setAlarmSetting(setting) {
      alarmSetting = setting;
    },
    setChannelBlocked(blocked) {
      channelBlocked = blocked;
    },
    async getNotificationSettings() {
      return {
        authorizationStatus,
        android: { alarm: alarmSetting },
      };
    },
    async getChannel(channelId) {
      return { id: channelId, blocked: channelBlocked };
    },
    async openNotificationSettings(channelId) {
      openedNotificationSettings.push(channelId || null);
    },
    async openAlarmPermissionSettings() {
      openedAlarmSettingsCount += 1;
    },
    async requestPermission() {
      if (authorizationStatus === -1) {
        authorizationStatus = 1;
      }
      return { authorizationStatus };
    },
    async createChannel(channel) {
      channels.push(channel);
      return channel.id;
    },
    async setNotificationCategories(nextCategories) {
      categories.push(...nextCategories);
    },
    async getTriggerNotifications() {
      return [...triggers.values()];
    },
    async getDisplayedNotifications() {
      return [...displayed.values()];
    },
    async createTriggerNotification(notification, trigger) {
      triggers.set(notification.id, { notification, trigger: { ...trigger } });
      return notification.id;
    },
    async displayNotification(notification) {
      displayed.set(notification.id, {
        id: notification.id,
        date: clock.now(),
        notification,
      });
      return notification.id;
    },
    async cancelTriggerNotification(id) {
      triggers.delete(id);
    },
    async cancelTriggerNotifications(ids) {
      if (Array.isArray(ids)) {
        ids.forEach((id) => triggers.delete(id));
      } else {
        triggers.clear();
      }
    },
    async cancelDisplayedNotification(id) {
      displayed.delete(id);
    },
    async cancelDisplayedNotifications(ids) {
      if (Array.isArray(ids)) {
        ids.forEach((id) => displayed.delete(id));
      } else {
        displayed.clear();
      }
    },
    onForegroundEvent(listener) {
      foregroundListeners.add(listener);
      return () => foregroundListeners.delete(listener);
    },
    async getInitialNotification() {
      return this.initialNotification ?? null;
    },
    fireHourlyTrigger(platformOS = 'android') {
      const entry = triggers.get(HOURLY_TRIGGER_ID);
      if (!entry) return null;

      const firedNotification = entry.notification;
      displayed.set(firedNotification.id, {
        id: firedNotification.id,
        date: clock.now(),
        notification: firedNotification,
      });

      if (entry.trigger.repeatFrequency === REPEAT_FREQUENCY.HOURLY) {
        triggers.set(HOURLY_TRIGGER_ID, {
          notification: firedNotification,
          trigger: {
            ...entry.trigger,
            timestamp: entry.trigger.timestamp + HOURLY_INTERVAL_MS,
          },
        });
      } else {
        triggers.delete(HOURLY_TRIGGER_ID);
      }

      if (platformOS === 'android') {
        // Android OS enforces timeoutAfter natively via NotificationManager.
      }
      return firedNotification;
    },
    simulateAndroidTimeout(id) {
      displayed.delete(id);
    },
    emitForeground(event) {
      foregroundListeners.forEach((listener) => listener(event));
    },
  };
}

function makeAyah(globalNumber) {
  return {
    id: `2:${globalNumber}`,
    globalNumber,
    surah: 'البقرة',
    number: String(globalNumber),
    reference: `آية ${globalNumber}`,
    text: `نص الآية رقم ${globalNumber}`,
    tweetText: `يقول النبي ﷺ : «بلغوا عني ولو آية»\n\n﴿ نص الآية رقم ${globalNumber} ۝${globalNumber}﴾`,
  };
}

test('Scenario 1, 2, 3: schedules hourly first ayah, enforces 1-min timeout, and keeps hourly cadence when ignored', async () => {
  let currentTime = new Date(2026, 11, 10, 10, 0, 0, 0).getTime();
  const clock = { now: () => currentTime };
  const storage = memoryStorage();
  const notifee = createFakeNotifee(clock);
  const timers = createFakeTimers(clock);
  const controller = createReminderController({
    notifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    openCompose: async () => {},
    appState: createFakeAppState('active'),
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  const ayahs = [makeAyah(101), makeAyah(102), makeAyah(103)];
  await controller.initialize();
  await controller.syncAppAyahs(ayahs);

  const scheduled = await notifee.getTriggerNotifications();
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].notification.id, HOURLY_TRIGGER_ID);
  assert.equal(scheduled[0].notification.data.ayahGlobalNumber, '101');
  assert.equal(scheduled[0].notification.android.timeoutAfter, NOTIFICATION_TIMEOUT_MS);
  assert.equal(scheduled[0].trigger.timestamp, currentTime + HOURLY_INTERVAL_MS);
  assert.equal(scheduled[0].trigger.repeatFrequency, REPEAT_FREQUENCY.HOURLY);
  // Inexact alarms only: Google Play restricts SCHEDULE_EXACT_ALARM to alarm/calendar apps.
  assert.equal(scheduled[0].trigger.alarmManager.type, ALARM_TYPE.SET_AND_ALLOW_WHILE_IDLE);

  // Hour 1 fires
  currentTime += HOURLY_INTERVAL_MS;
  const fired1 = notifee.fireHourlyTrigger('android');
  assert.equal(fired1.data.ayahGlobalNumber, '101');
  assert.equal((await notifee.getDisplayedNotifications()).length, 1);

  // User ignores notification for 1 minute -> Android timeoutAfter cancels it
  currentTime += NOTIFICATION_TIMEOUT_MS;
  notifee.simulateAndroidTimeout(HOURLY_TRIGGER_ID);
  assert.equal((await notifee.getDisplayedNotifications()).length, 0);

  // Next hour is still scheduled exactly 1 hour after Hour 1
  const afterIgnoreScheduled = await notifee.getTriggerNotifications();
  assert.equal(afterIgnoreScheduled.length, 1);
  assert.equal(
    afterIgnoreScheduled[0].trigger.timestamp,
    new Date(2026, 11, 10, 12, 0, 0, 0).getTime()
  );
  controller.dispose();
});

test('Scenario 2 (iOS mitigation): auto-dismisses delivered notification after 1 minute in foreground and on foreground resume', async () => {
  let currentTime = new Date(2026, 11, 10, 10, 0, 0, 0).getTime();
  const clock = { now: () => currentTime };
  const storage = memoryStorage();
  const notifee = createFakeNotifee(clock);
  const timers = createFakeTimers(clock);
  const appState = createFakeAppState('active');
  const controller = createReminderController({
    notifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    openCompose: async () => {},
    appState,
    platform: { OS: 'ios' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller.initialize();
  await controller.syncAppAyahs([makeAyah(101), makeAyah(102), makeAyah(103)]);

  currentTime += HOURLY_INTERVAL_MS;
  const fired = notifee.fireHourlyTrigger('ios');
  await controller.handleNotificationEvent({
    type: EVENT_TYPE.DELIVERED,
    detail: { notification: fired },
  });

  assert.equal((await notifee.getDisplayedNotifications()).length, 1);
  currentTime += NOTIFICATION_TIMEOUT_MS;
  timers.flushDue();
  await Promise.resolve();
  assert.equal((await notifee.getDisplayedNotifications()).length, 0);

  // Also test cleanup when app returns to active after 61s
  await notifee.displayNotification({
    ...fired,
    id: ACTIVE_DISPLAYED_ID,
    data: { ...fired.data, displayedAt: String(currentTime) },
  });
  currentTime += NOTIFICATION_TIMEOUT_MS + 1000;
  appState.setState('background');
  appState.setState('active');
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal((await notifee.getDisplayedNotifications()).length, 0);
  controller.dispose();
});

test('Scenario 4: pressing change-ayah immediately replaces displayed notification without repeating previous ayah or cancelling hourly trigger', async () => {
  let currentTime = new Date(2026, 11, 10, 10, 0, 0, 0).getTime();
  const clock = { now: () => currentTime };
  const storage = memoryStorage();
  const notifee = createFakeNotifee(clock);
  const timers = createFakeTimers(clock);
  const controller = createReminderController({
    notifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    openCompose: async () => {},
    appState: createFakeAppState('background'),
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller.initialize();
  await controller.syncAppAyahs([makeAyah(101), makeAyah(102), makeAyah(103)]);

  currentTime += HOURLY_INTERVAL_MS;
  const firstNotification = notifee.fireHourlyTrigger('android');

  // Press "تغيير الآية" in background
  await controller.handleNotificationEvent({
    type: EVENT_TYPE.ACTION_PRESS,
    detail: {
      notification: firstNotification,
      pressAction: { id: ACTION_CHANGE_AYAH_ID },
    },
  });

  let displayed = await notifee.getDisplayedNotifications();
  assert.equal(displayed.length, 1);
  assert.equal(displayed[0].id, ACTIVE_DISPLAYED_ID);
  assert.equal(displayed[0].notification.data.ayahGlobalNumber, '102');
  assert.equal(displayed[0].notification.android.timeoutAfter, NOTIFICATION_TIMEOUT_MS);

  // Press "تغيير الآية" again after 1 second
  currentTime += 1000;
  await controller.handleNotificationEvent({
    type: EVENT_TYPE.ACTION_PRESS,
    detail: {
      notification: displayed[0].notification,
      pressAction: { id: ACTION_CHANGE_AYAH_ID },
    },
  });

  displayed = await notifee.getDisplayedNotifications();
  assert.equal(displayed.length, 1);
  assert.equal(displayed[0].notification.data.ayahGlobalNumber, '103');

  // Hourly trigger must remain intact!
  const triggers = await notifee.getTriggerNotifications();
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].notification.id, HOURLY_TRIGGER_ID);
  controller.dispose();
});

test('Scenario 5 & 6: pressing publish opens X, stops reminders for today, survives restart/reboot, and resumes next day', async () => {
  let currentTime = new Date(2026, 11, 10, 14, 0, 0, 0).getTime();
  const clock = { now: () => currentTime };
  const storage = memoryStorage();
  const notifee = createFakeNotifee(clock);
  const timers = createFakeTimers(clock);
  const openedTexts = [];
  const appState = createFakeAppState('background');

  const controller1 = createReminderController({
    notifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    openCompose: async (text) => {
      assert.equal(appState.currentState, 'active');
      openedTexts.push(text);
    },
    appState,
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller1.initialize();
  await controller1.syncAppAyahs([makeAyah(101), makeAyah(102), makeAyah(103)]);

  currentTime += HOURLY_INTERVAL_MS;
  const fired = notifee.fireHourlyTrigger('android');

  // Switch to 102, then press "نشر" on 102
  await controller1.handleNotificationEvent({
    type: EVENT_TYPE.ACTION_PRESS,
    detail: { notification: fired, pressAction: { id: ACTION_CHANGE_AYAH_ID } },
  });
  const replacement = (await notifee.getDisplayedNotifications())[0].notification;

  const publishPromise = controller1.handleNotificationEvent({
    type: EVENT_TYPE.ACTION_PRESS,
    detail: { notification: replacement, pressAction: { id: ACTION_PUBLISH_ID } },
  });
  // Simulate Android bringing activity to foreground right after launchActivity tap
  setTimeout(() => appState.setState('active'), 5);
  await publishPromise;

  assert.deepEqual(openedTexts, [makeAyah(102).tweetText]);
  assert.deepEqual(await createPublishedAyahsStore(storage).load(), [102]);
  assert.equal((await notifee.getDisplayedNotifications()).length, 0);

  const expectedTomorrowMidnight = new Date(2026, 11, 11, 0, 0, 0, 0).getTime();
  let triggers = await notifee.getTriggerNotifications();
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].trigger.timestamp, expectedTomorrowMidnight);
  assert.equal(triggers[0].trigger.alarmManager.type, ALARM_TYPE.SET_AND_ALLOW_WHILE_IDLE);
  assert.equal(triggers[0].notification.data.ayahGlobalNumber, '101');
  controller1.dispose();

  // Scenario 6: App closed & device rebooted later on the SAME day (2026-12-10 18:00)
  currentTime = new Date(2026, 11, 10, 18, 0, 0, 0).getTime();
  const controller2 = createReminderController({
    notifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    openCompose: async () => {},
    appState: createFakeAppState('active'),
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller2.initialize();
  await controller2.syncAppAyahs([makeAyah(201), makeAyah(202), makeAyah(203)]);

  triggers = await notifee.getTriggerNotifications();
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].trigger.timestamp, expectedTomorrowMidnight);
  controller2.dispose();

  // Next day arrives (2026-12-11 08:00) -> pause clears and hourly reminders resume
  currentTime = new Date(2026, 11, 11, 8, 0, 0, 0).getTime();
  const controller3 = createReminderController({
    notifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    openCompose: async () => {},
    appState: createFakeAppState('active'),
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller3.initialize();
  await controller3.syncAppAyahs([makeAyah(301), makeAyah(302), makeAyah(303)]);
  triggers = await notifee.getTriggerNotifications();
  assert.equal(triggers.length, 1);
  assert.equal(triggers[0].notification.data.ayahGlobalNumber, '301');
  assert.equal(triggers[0].trigger.timestamp, currentTime + HOURLY_INTERVAL_MS);
  controller3.dispose();
});

test('Scenario 7: deduplicates simultaneous cold-start publish events and rolls back if opening X fails', async () => {
  let currentTime = new Date(2026, 11, 10, 12, 0, 0, 0).getTime();
  const clock = { now: () => currentTime };
  const storage = memoryStorage();
  const notifee = createFakeNotifee(clock);
  const timers = createFakeTimers(clock);
  let openCount = 0;
  let shouldFailOpen = true;

  const controller = createReminderController({
    notifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    openCompose: async () => {
      openCount += 1;
      if (shouldFailOpen) {
        throw new Error('Cannot open X');
      }
    },
    appState: createFakeAppState('active'),
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller.initialize();
  await controller.syncAppAyahs([makeAyah(501), makeAyah(502), makeAyah(503)]);

  currentTime += HOURLY_INTERVAL_MS;
  const fired = notifee.fireHourlyTrigger('android');

  // Failed openCompose rolls back publishedStore AND does not pause reminders
  await assert.rejects(
    () => controller.handleNotificationEvent({
      type: EVENT_TYPE.ACTION_PRESS,
      detail: { notification: fired, pressAction: { id: ACTION_PUBLISH_ID } },
    }),
    /Cannot open X/
  );
  assert.deepEqual(await createPublishedAyahsStore(storage).load(), []);
  assert.equal((await createReminderStateStore(storage).load()).pausedDate, null);

  // Now simulate simultaneous initialNotification + foregroundEvent for successful publish
  shouldFailOpen = false;
  openCount = 0;
  await Promise.all([
    controller.handleNotificationEvent({
      type: EVENT_TYPE.ACTION_PRESS,
      detail: { notification: fired, pressAction: { id: ACTION_PUBLISH_ID } },
    }),
    controller.handleNotificationEvent({
      type: EVENT_TYPE.ACTION_PRESS,
      detail: { notification: fired, pressAction: { id: ACTION_PUBLISH_ID } },
    }),
  ]);

  assert.equal(openCount, 1);
  assert.equal((await notifee.getTriggerNotifications()).length, 1);
  controller.dispose();
});

test('Test notifications stay completely isolated from scheduled reminders, pause state, and history', async () => {
  let currentTime = new Date(2026, 11, 10, 14, 0, 0, 0).getTime();
  const clock = { now: () => currentTime };
  const storage = memoryStorage();
  const notifee = createFakeNotifee(clock);
  const timers = createFakeTimers(clock);
  const reminderStore = createReminderStateStore(storage);
  const publishedStore = createPublishedAyahsStore(storage);
  const historyStore = createPublishedHistoryStore(storage);
  const settingsStore = createAppSettingsStore(storage);
  const openedTexts = [];

  const controller = createReminderController({
    notifee,
    reminderStore,
    publishedStore,
    historyStore,
    settingsStore,
    openCompose: async (text) => openedTexts.push(text),
    appState: createFakeAppState('active'),
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller.initialize();
  await controller.syncAppAyahs([makeAyah(101), makeAyah(102), makeAyah(103)]);

  const initialTriggers = await notifee.getTriggerNotifications();
  const initialState = await reminderStore.load();
  assert.equal(initialTriggers.length, 1);
  const initialTimestamp = initialTriggers[0].trigger.timestamp;

  const testResult = await controller.sendTestNotification();
  assert.equal(testResult.sent, true);
  assert.equal(testResult.ayah.globalNumber, 101);

  const displayedBefore = await notifee.getDisplayedNotifications();
  assert.equal(displayedBefore.length, 1);
  assert.equal(displayedBefore[0].id, TEST_NOTIFICATION_ID);
  assert.equal(displayedBefore[0].notification.data.kind, TEST_REMINDER_KIND);

  // Action: Change Ayah on test notification
  const changeResult = await controller.handleNotificationEvent({
    type: EVENT_TYPE.ACTION_PRESS,
    detail: {
      notification: displayedBefore[0].notification,
      pressAction: { id: ACTION_CHANGE_AYAH_ID },
    },
  });
  assert.equal(changeResult.replaced, true);
  assert.equal(changeResult.isTest, true);
  assert.equal(changeResult.ayah.globalNumber, 102);

  // Action: Publish on test notification -> opens X only, zero mutation to history/published/schedule
  const displayedAfterChange = await notifee.getDisplayedNotifications();
  const publishResult = await controller.handleNotificationEvent({
    type: EVENT_TYPE.ACTION_PRESS,
    detail: {
      notification: displayedAfterChange[0].notification,
      pressAction: { id: ACTION_PUBLISH_ID },
    },
  });
  assert.equal(publishResult.published, true);
  assert.equal(publishResult.isTest, true);
  assert.equal(openedTexts.length, 1);
  assert.ok(openedTexts[0].includes('102'));
  assert.equal((await notifee.getDisplayedNotifications()).length, 0);

  // Verify real reminder state and trigger untouched
  assert.deepEqual(await publishedStore.load(), []);
  assert.deepEqual(await historyStore.load(), []);
  const afterState = await reminderStore.load();
  assert.equal(afterState.pausedDate, null);
  assert.equal(afterState.activeAyahGlobalNumber, initialState.activeAyahGlobalNumber);
  const triggersAfter = await notifee.getTriggerNotifications();
  assert.equal(triggersAfter.length, 1);
  assert.equal(triggersAfter[0].notification.id, HOURLY_TRIGGER_ID);
  assert.equal(triggersAfter[0].trigger.timestamp, initialTimestamp);

  controller.dispose();
});

test('Supports toggling reminders, active hours horizon, disabling, and manual resume after publish pause', async () => {
  let currentTime = new Date(2026, 11, 10, 21, 30, 0, 0).getTime();
  const clock = { now: () => currentTime };
  const storage = memoryStorage();
  const notifee = createFakeNotifee(clock);
  const timers = createFakeTimers(clock);
  const reminderStore = createReminderStateStore(storage);
  const publishedStore = createPublishedAyahsStore(storage);
  const historyStore = createPublishedHistoryStore(storage);
  const settingsStore = createAppSettingsStore(storage);

  const controller = createReminderController({
    notifee,
    reminderStore,
    publishedStore,
    historyStore,
    settingsStore,
    openCompose: async () => {},
    appState: createFakeAppState('active'),
    platform: { OS: 'android' },
    now: clock.now,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn,
  });

  await controller.initialize();
  await controller.syncAppAyahs([makeAyah(201), makeAyah(202)]);

  // Switch to 2-hour interval with 08:00..22:00 active window (next from 21:30+2h=23:30 skips to 08:00 tomorrow)
  await controller.applyReminderSettings({
    reminderIntervalHours: 2,
    activeHoursEnabled: true,
    activeStartHour: 8,
    activeEndHour: 22,
  });

  const slotTriggers = await notifee.getTriggerNotifications();
  assert.ok(slotTriggers.length > 1);
  assert.ok(slotTriggers[0].notification.id.startsWith(REMINDER_SLOT_PREFIX));
  assert.equal(new Date(slotTriggers[0].trigger.timestamp).getHours(), 8);

  // Move to morning 08:00, publish from reminder -> pauses today, records history
  currentTime = new Date(2026, 11, 11, 8, 0, 0, 0).getTime();
  const firedSlot = slotTriggers[0].notification;
  await controller.handleNotificationEvent({
    type: EVENT_TYPE.ACTION_PRESS,
    detail: { notification: firedSlot, pressAction: { id: ACTION_PUBLISH_ID } },
  });

  const history = await historyStore.load();
  assert.deepEqual(history.map((item) => item.globalNumber), [201]);
  assert.equal((await reminderStore.load()).pausedDate, '2026-12-11');

  // Resume today manually -> schedules within today (10:00 AM with 2h interval)
  await controller.resumeRemindersToday();
  const resumedTriggers = await notifee.getTriggerNotifications();
  assert.equal((await reminderStore.load()).pausedDate, null);
  assert.equal(new Date(resumedTriggers[0].trigger.timestamp).getDate(), 11);
  assert.equal(new Date(resumedTriggers[0].trigger.timestamp).getHours(), 10);

  // Disable reminders completely -> removes all triggers
  await controller.applyReminderSettings({ remindersEnabled: false });
  assert.equal((await notifee.getTriggerNotifications()).length, 0);
  assert.equal((await reminderStore.load()).nextTriggerAt, null);

  controller.dispose();
});

test('Reports accurate diagnostics and routes system settings cleanly on Android and iOS', async () => {
  const clock = { now: () => new Date(2026, 11, 10, 12, 0, 0, 0).getTime() };
  const storage = memoryStorage();
  const androidNotifee = createFakeNotifee(clock);
  androidNotifee.setChannelBlocked(true);
  androidNotifee.setAlarmSetting(0);

  const androidController = createReminderController({
    notifee: androidNotifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    settingsStore: createAppSettingsStore(storage),
    openCompose: async () => {},
    platform: { OS: 'android' },
    now: clock.now,
  });

  const diag = await androidController.getDiagnostics();
  assert.equal(diag.authorized, true);
  assert.equal(diag.channelBlocked, true);
  assert.equal('exactAlarmEnabled' in diag, false);

  const testBlocked = await androidController.sendTestNotification();
  assert.equal(testBlocked.sent, false);
  assert.equal(testBlocked.reason, 'channel-blocked');

  await androidController.openSystemNotificationSettings();
  assert.equal('openExactAlarmSettings' in androidController, false);
  assert.deepEqual(androidNotifee.openedNotificationSettings, ['balaghu-daily-ayah']);
  assert.equal(androidNotifee.getOpenedAlarmSettingsCount(), 0);
  androidController.dispose();

  // iOS falls back to openSystemSettings (Linking.openSettings)
  const iosNotifee = createFakeNotifee(clock);
  iosNotifee.setAuthorizationStatus(0);
  let iosSettingsOpened = 0;
  const iosController = createReminderController({
    notifee: iosNotifee,
    reminderStore: createReminderStateStore(storage),
    publishedStore: createPublishedAyahsStore(storage),
    settingsStore: createAppSettingsStore(storage),
    openCompose: async () => {},
    openSystemSettings: async () => {
      iosSettingsOpened += 1;
    },
    platform: { OS: 'ios' },
    now: clock.now,
  });

  const iosDiag = await iosController.getDiagnostics();
  assert.equal(iosDiag.authorized, false);
  await iosController.openSystemNotificationSettings();
  assert.equal(iosSettingsOpened, 1);
  iosController.dispose();
});
