import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTION_CHANGE_AYAH_ID,
  ACTION_PUBLISH_ID,
  ANDROID_STYLE,
  HOURLY_INTERVAL_MS,
  HOURLY_TRIGGER_ID,
  MAX_SCHEDULED_SLOTS,
  NOTIFICATION_TIMEOUT_MS,
  REMINDER_CATEGORY_ID,
  REMINDER_CHANNEL_ID,
  REMINDER_SLOT_PREFIX,
  TEST_NOTIFICATION_ID,
  TEST_REMINDER_KIND,
  advanceToActiveWindow,
  buildReminderNotification,
  computeSchedulePlan,
  computeScheduleSlots,
  getLocalDateKey,
  getStartOfNextLocalDayMs,
  isMinuteInActiveWindow,
  selectAlternativeAyah,
  selectInitialReminderAyah,
} from '../src/mobile/notifications/reminderPlanner.js';

function ayah(globalNumber) {
  return {
    id: `2:${globalNumber}`,
    globalNumber,
    surah: 'البقرة',
    number: String(globalNumber),
    reference: `آية ${globalNumber}`,
    text: `نص ${globalNumber}`,
    tweetText: `تغريدة ${globalNumber}`,
  };
}

test('computes local calendar date key and next local midnight timestamp', () => {
  const sampleDate = new Date(2026, 11, 10, 14, 35, 20, 500);
  const expectedTomorrow = new Date(2026, 11, 11, 0, 0, 0, 0).getTime();

  assert.equal(getLocalDateKey(sampleDate.getTime()), '2026-12-10');
  assert.equal(getStartOfNextLocalDayMs(sampleDate.getTime()), expectedTomorrow);
});

test('selectInitialReminderAyah picks the first unpublished ayah currently in the app', () => {
  const ayahs = [ayah(10), ayah(20), ayah(30)];

  assert.equal(
    selectInitialReminderAyah({ availableAyahs: ayahs, publishedNumbers: [] })?.globalNumber,
    10
  );
  assert.equal(
    selectInitialReminderAyah({ availableAyahs: ayahs, publishedNumbers: [10] })?.globalNumber,
    20
  );
  assert.equal(
    selectInitialReminderAyah({ availableAyahs: ayahs, publishedNumbers: [10, 20, 30] })?.globalNumber,
    10
  );
});

test('selectAlternativeAyah rotates through available ayahs without repeating previous ayah', () => {
  const ayahs = [ayah(1), ayah(2), ayah(3)];

  const second = selectAlternativeAyah({
    availableAyahs: ayahs,
    previousGlobalNumber: 1,
  });
  const third = selectAlternativeAyah({
    availableAyahs: ayahs,
    previousGlobalNumber: 2,
  });
  const backToFirst = selectAlternativeAyah({
    availableAyahs: ayahs,
    previousGlobalNumber: 3,
  });

  assert.equal(second?.globalNumber, 2);
  assert.equal(third?.globalNumber, 3);
  assert.equal(backToFirst?.globalNumber, 1);

  const single = selectAlternativeAyah({
    availableAyahs: [ayah(99)],
    previousGlobalNumber: 99,
  });
  assert.equal(single?.globalNumber, 99);
});

test('buildReminderNotification configures 1-minute timeout, actions, big text, and iOS category', () => {
  const notification = buildReminderNotification({ ayah: ayah(262) });

  assert.equal(notification.id, HOURLY_TRIGGER_ID);
  assert.equal(notification.android.channelId, REMINDER_CHANNEL_ID);
  assert.equal(notification.android.timeoutAfter, NOTIFICATION_TIMEOUT_MS);
  assert.equal(notification.android.autoCancel, true);
  assert.equal(notification.android.style.type, ANDROID_STYLE.BIGTEXT);
  assert.equal(notification.android.actions[0].title, 'نشر');
  assert.equal(notification.android.actions[0].pressAction.id, ACTION_PUBLISH_ID);
  assert.equal(notification.android.actions[0].pressAction.launchActivity, 'default');
  assert.equal(notification.android.actions[1].title, 'تغيير الآية');
  assert.equal(notification.android.actions[1].pressAction.id, ACTION_CHANGE_AYAH_ID);
  assert.equal(notification.android.actions[1].pressAction.launchActivity, undefined);
  assert.equal(notification.ios.categoryId, REMINDER_CATEGORY_ID);
  assert.equal(notification.data.ayahGlobalNumber, '262');
});

test('computeSchedulePlan prevents duplicates, preserves active schedule, and enforces daily pause', () => {
  const nowMs = new Date(2026, 11, 10, 14, 0, 0, 0).getTime();
  const tomorrowMidnight = new Date(2026, 11, 11, 0, 0, 0, 0).getTime();
  const firstAyah = ayah(10);
  const secondAyah = ayah(20);

  const initialPlan = computeSchedulePlan({
    nowMs,
    pausedDate: null,
    existingTriggers: [],
    targetAyah: firstAyah,
  });
  assert.equal(initialPlan.action, 'schedule');
  assert.equal(initialPlan.timestamp, nowMs + HOURLY_INTERVAL_MS);

  const activeNotification = buildReminderNotification({ ayah: firstAyah });
  const keepPlan = computeSchedulePlan({
    nowMs: nowMs + 10 * 60 * 1000,
    pausedDate: null,
    existingTriggers: [
      {
        notification: activeNotification,
        trigger: { timestamp: nowMs + HOURLY_INTERVAL_MS },
      },
      {
        notification: { id: 'stray-duplicate' },
        trigger: { timestamp: nowMs + 1000 },
      },
    ],
    targetAyah: firstAyah,
  });
  assert.equal(keepPlan.action, 'keep');
  assert.equal(keepPlan.timestamp, nowMs + HOURLY_INTERVAL_MS);
  assert.deepEqual(keepPlan.extraTriggerIds, ['stray-duplicate']);

  const refreshAyahPlan = computeSchedulePlan({
    nowMs: nowMs + 10 * 60 * 1000,
    pausedDate: null,
    existingTriggers: [
      {
        notification: activeNotification,
        trigger: { timestamp: nowMs + HOURLY_INTERVAL_MS },
      },
    ],
    targetAyah: secondAyah,
  });
  assert.equal(refreshAyahPlan.action, 'schedule');
  assert.equal(refreshAyahPlan.timestamp, nowMs + HOURLY_INTERVAL_MS);

  const pausedPlan = computeSchedulePlan({
    nowMs,
    pausedDate: '2026-12-10',
    existingTriggers: [
      {
        notification: activeNotification,
        trigger: { timestamp: nowMs + HOURLY_INTERVAL_MS },
      },
    ],
    targetAyah: secondAyah,
  });
  assert.equal(pausedPlan.action, 'schedule');
  assert.equal(pausedPlan.pausedToday, true);
  assert.equal(pausedPlan.timestamp, tomorrowMidnight);
});

test('handles active window checks and overnight rollovers cleanly', () => {
  assert.equal(isMinuteInActiveWindow(8 * 60, 8, 22), true);
  assert.equal(isMinuteInActiveWindow(22 * 60, 8, 22), true);
  assert.equal(isMinuteInActiveWindow(22 * 60 + 1, 8, 22), false);
  assert.equal(isMinuteInActiveWindow(7 * 60 + 59, 8, 22), false);
  assert.equal(isMinuteInActiveWindow(23 * 60, 20, 4), true);
  assert.equal(isMinuteInActiveWindow(3 * 60, 20, 4), true);
  assert.equal(isMinuteInActiveWindow(12 * 60, 20, 4), false);

  const lateNight = new Date(2026, 11, 10, 22, 30, 0, 0).getTime();
  const nextMorning = new Date(2026, 11, 11, 8, 0, 0, 0).getTime();
  assert.equal(
    advanceToActiveWindow(lateNight, { activeHoursEnabled: true, activeStartHour: 8, activeEndHour: 22 }),
    nextMorning
  );
});

test('computes disabled, slot-horizon, and test-notification plans', () => {
  const nowMs = new Date(2026, 11, 10, 20, 30, 0, 0).getTime();
  const firstAyah = ayah(10);

  const disabled = computeSchedulePlan({
    nowMs,
    existingTriggers: [{ notification: { id: HOURLY_TRIGGER_ID }, trigger: { timestamp: nowMs + 1000 } }],
    targetAyah: firstAyah,
    settings: { remindersEnabled: false },
  });
  assert.equal(disabled.action, 'disable');
  assert.deepEqual(disabled.extraTriggerIds, [HOURLY_TRIGGER_ID]);

  const customSlots = computeScheduleSlots({
    nowMs,
    pausedDate: null,
    settings: {
      remindersEnabled: true,
      reminderIntervalHours: 2,
      activeHoursEnabled: true,
      activeStartHour: 8,
      activeEndHour: 22,
    },
    count: 4,
  });
  assert.equal(customSlots.length, 4);
  assert.equal(new Date(customSlots[0]).getHours(), 8);
  assert.equal(new Date(customSlots[1]).getHours(), 10);
  assert.equal(new Date(customSlots[2]).getHours(), 12);

  const slotPlan = computeSchedulePlan({
    nowMs,
    pausedDate: null,
    existingTriggers: [],
    targetAyah: firstAyah,
    settings: {
      remindersEnabled: true,
      reminderIntervalHours: 2,
      activeHoursEnabled: true,
      activeStartHour: 8,
      activeEndHour: 22,
    },
  });
  assert.equal(slotPlan.mode, 'slot-horizon');
  assert.equal(slotPlan.action, 'schedule-slots');
  assert.equal(slotPlan.timestamps.length, MAX_SCHEDULED_SLOTS);
  assert.ok(REMINDER_SLOT_PREFIX.length > 0);

  const testNotif = buildReminderNotification({
    id: TEST_NOTIFICATION_ID,
    kind: TEST_REMINDER_KIND,
    ayah: firstAyah,
    isTest: true,
  });
  assert.equal(testNotif.id, TEST_NOTIFICATION_ID);
  assert.equal(testNotif.data.kind, TEST_REMINDER_KIND);
  assert.ok(testNotif.subtitle.includes('إشعار تجريبي'));
});
