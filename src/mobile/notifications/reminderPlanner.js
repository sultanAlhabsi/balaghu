import { createDefaultAppSettings } from '../storage/createAppSettingsStore.js';
import { normalizeAyahSnapshot } from '../storage/createReminderStateStore.js';

export const HOURLY_INTERVAL_MS = 60 * 60 * 1000;
export const NOTIFICATION_TIMEOUT_MS = 60 * 1000;
export const SCHEDULE_DRIFT_TOLERANCE_MS = 60 * 1000;

export const HOURLY_TRIGGER_ID = 'balaghu-hourly-reminder';
export const ACTIVE_DISPLAYED_ID = 'balaghu-active-ayah';
export const TEST_NOTIFICATION_ID = 'balaghu-test-reminder';
export const REMINDER_SLOT_PREFIX = 'balaghu-reminder-slot-';
export const MAX_SCHEDULED_SLOTS = 32;
export const MIN_SLOT_HORIZON_TO_KEEP = 16;

export const REMINDER_CHANNEL_ID = 'balaghu-daily-ayah';
export const REMINDER_CATEGORY_ID = 'BALAGHU_AYAH_REMINDER';

export const ACTION_PUBLISH_ID = 'publish';
export const ACTION_CHANGE_AYAH_ID = 'change-ayah';

export const REMINDER_KIND = 'daily-ayah-reminder';
export const TEST_REMINDER_KIND = 'test-ayah-reminder';
export const REMINDER_PAYLOAD_VERSION = '1';
export const NOTIFICATION_SMALL_ICON = 'notification_ayah';

export const FALLBACK_TEST_AYAH = Object.freeze({
  id: '1:1',
  globalNumber: 1,
  surah: 'الفاتحة',
  number: '١',
  reference: 'آية ١',
  text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
  tweetText:
    'يقول النبي ﷺ : «بلغوا عني ولو آية»\n\n﴿ بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝١﴾\n\n#بلغوا_عنّي_ولو_آية\n#سورة_الفاتحة',
});

export const EVENT_TYPE = Object.freeze({
  DISMISSED: 0,
  PRESS: 1,
  ACTION_PRESS: 2,
  DELIVERED: 3,
});

export const AUTHORIZATION_STATUS = Object.freeze({
  NOT_DETERMINED: -1,
  DENIED: 0,
  AUTHORIZED: 1,
  PROVISIONAL: 2,
});

export const TRIGGER_TYPE = Object.freeze({
  TIMESTAMP: 0,
});

export const REPEAT_FREQUENCY = Object.freeze({
  HOURLY: 0,
});

// Inexact alarms only: Google Play restricts SCHEDULE_EXACT_ALARM to alarm/calendar apps,
// so the permission is blocked in app.json and reminders may drift by a few minutes in Doze.
export const ALARM_TYPE = Object.freeze({
  SET_AND_ALLOW_WHILE_IDLE: 1,
});

export const ANDROID_IMPORTANCE = Object.freeze({
  HIGH: 4,
});

export const ANDROID_STYLE = Object.freeze({
  BIGTEXT: 1,
});

function padTwo(value) {
  return String(value).padStart(2, '0');
}

export function getLocalDateKey(nowMs = Date.now()) {
  const date = new Date(nowMs);
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`;
}

export function getStartOfNextLocalDayMs(nowMs = Date.now()) {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0).getTime();
}

export function isReminderPausedToday(pausedDate, nowMs = Date.now()) {
  return typeof pausedDate === 'string' && pausedDate === getLocalDateKey(nowMs);
}

function toPublishedSet(publishedNumbers) {
  return new Set(
    [...(publishedNumbers || [])]
      .map(Number)
      .filter((number) => Number.isInteger(number) && number >= 1 && number <= 6236)
  );
}

function getValidAyahs(availableAyahs) {
  if (!Array.isArray(availableAyahs)) {
    return [];
  }

  return availableAyahs
    .map(normalizeAyahSnapshot)
    .filter(Boolean);
}

export function selectInitialReminderAyah({ availableAyahs, publishedNumbers = [] }) {
  const valid = getValidAyahs(availableAyahs);
  if (valid.length === 0) {
    return null;
  }

  const publishedSet = toPublishedSet(publishedNumbers);
  return valid.find((ayah) => !publishedSet.has(ayah.globalNumber)) || valid[0];
}

export function selectAlternativeAyah({
  availableAyahs,
  publishedNumbers = [],
  previousGlobalNumber = null,
}) {
  const valid = getValidAyahs(availableAyahs);
  if (valid.length === 0) {
    return null;
  }

  const publishedSet = toPublishedSet(publishedNumbers);
  const unpublished = valid.filter((ayah) => !publishedSet.has(ayah.globalNumber));
  const pool = unpublished.length > 0 ? unpublished : valid;

  const previousIndex = pool.findIndex((ayah) => ayah.globalNumber === previousGlobalNumber);
  if (previousIndex !== -1) {
    for (let offset = 1; offset < pool.length; offset += 1) {
      const candidate = pool[(previousIndex + offset) % pool.length];
      if (candidate.globalNumber !== previousGlobalNumber) {
        return candidate;
      }
    }
    return pool[previousIndex];
  }

  const alternative = pool.find((ayah) => ayah.globalNumber !== previousGlobalNumber);
  return alternative || pool[0];
}

export function extractAyahFromNotification(notification, availableAyahs = []) {
  const data = notification?.data;
  if (data && typeof data.ayahJson === 'string') {
    try {
      const parsed = normalizeAyahSnapshot(JSON.parse(data.ayahJson));
      if (parsed) return parsed;
    } catch {
      // Fall back to globalNumber lookup below.
    }
  }

  const globalNumber = Number(data?.ayahGlobalNumber);
  if (Number.isInteger(globalNumber)) {
    const valid = getValidAyahs(availableAyahs);
    return valid.find((ayah) => ayah.globalNumber === globalNumber) || null;
  }

  return null;
}

export function isMinuteInActiveWindow(minutesOfDay, startHour, endHour) {
  const startMin = startHour * 60;
  const endMin = endHour * 60;

  if (startHour === endHour) {
    return minutesOfDay >= startMin && minutesOfDay < startMin + 60;
  }

  if (startHour < endHour) {
    return minutesOfDay >= startMin && minutesOfDay <= endMin;
  }

  return minutesOfDay >= startMin || minutesOfDay <= endMin;
}

export function advanceToActiveWindow(candidateMs, settings) {
  if (!settings?.activeHoursEnabled) {
    return candidateMs;
  }

  const startHour = Number.isInteger(settings.activeStartHour) ? settings.activeStartHour : 8;
  const endHour = Number.isInteger(settings.activeEndHour) ? settings.activeEndHour : 22;
  const date = new Date(candidateMs);
  const minutes = date.getHours() * 60 + date.getMinutes();

  if (isMinuteInActiveWindow(minutes, startHour, endHour)) {
    return candidateMs;
  }

  const todayStartMs = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    startHour,
    0,
    0,
    0
  ).getTime();

  if (todayStartMs > candidateMs) {
    return todayStartMs;
  }

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
    startHour,
    0,
    0,
    0
  ).getTime();
}

export function buildScheduleSignature(settings) {
  const intervalHours = settings?.reminderIntervalHours || 1;
  if (!settings?.activeHoursEnabled) {
    return `${intervalHours}:all`;
  }
  return `${intervalHours}:${settings.activeStartHour}-${settings.activeEndHour}`;
}

export function computeScheduleSlots({
  nowMs = Date.now(),
  pausedDate = null,
  settings = createDefaultAppSettings(),
  count = MAX_SCHEDULED_SLOTS,
} = {}) {
  const intervalHours = settings?.reminderIntervalHours || 1;
  const intervalMs = intervalHours * HOURLY_INTERVAL_MS;
  const pausedToday = isReminderPausedToday(pausedDate, nowMs);

  let cursor = pausedToday
    ? advanceToActiveWindow(getStartOfNextLocalDayMs(nowMs), settings)
    : advanceToActiveWindow(nowMs + intervalMs, settings);

  const slots = [];
  for (let index = 0; index < count; index += 1) {
    slots.push(cursor);
    const next = advanceToActiveWindow(cursor + intervalMs, settings);
    cursor = next > cursor ? next : cursor + intervalMs;
  }

  return slots;
}

export function buildReminderNotification({
  id = HOURLY_TRIGGER_ID,
  ayah,
  displayedAtMs = null,
  kind = REMINDER_KIND,
  isTest = false,
  scheduleSignature = null,
  accentColor = '#1F7A5C',
}) {
  const cleanAyah = normalizeAyahSnapshot(ayah);
  if (!cleanAyah) {
    throw new TypeError('Valid ayah snapshot is required to build reminder notification');
  }

  const verseBody = `﴿ ${cleanAyah.text} ۝${cleanAyah.number}﴾`;
  const data = {
    kind,
    payloadVersion: REMINDER_PAYLOAD_VERSION,
    ayahGlobalNumber: String(cleanAyah.globalNumber),
    ayahJson: JSON.stringify(cleanAyah),
  };

  if (typeof displayedAtMs === 'number' && Number.isFinite(displayedAtMs)) {
    data.displayedAt = String(displayedAtMs);
  }
  if (typeof scheduleSignature === 'string' && scheduleSignature.length > 0) {
    data.scheduleSignature = scheduleSignature;
  }

  const subtitlePrefix = isTest ? 'إشعار تجريبي • ' : '';

  return {
    id,
    title: 'بلغوا عني ولو آية',
    subtitle: `${subtitlePrefix}سورة ${cleanAyah.surah} • ${cleanAyah.reference}`,
    body: verseBody,
    data,
    android: {
      channelId: REMINDER_CHANNEL_ID,
      smallIcon: NOTIFICATION_SMALL_ICON,
      color: accentColor || '#1F7A5C',
      timeoutAfter: NOTIFICATION_TIMEOUT_MS,
      autoCancel: true,
      style: {
        type: ANDROID_STYLE.BIGTEXT,
        text: verseBody,
      },
      pressAction: {
        id: 'default',
        launchActivity: 'default',
      },
      actions: [
        {
          title: 'نشر',
          pressAction: {
            id: ACTION_PUBLISH_ID,
            launchActivity: 'default',
          },
        },
        {
          title: 'تغيير الآية',
          pressAction: {
            id: ACTION_CHANGE_AYAH_ID,
          },
        },
      ],
    },
    ios: {
      categoryId: REMINDER_CATEGORY_ID,
      sound: 'default',
      interruptionLevel: 'active',
    },
  };
}

function hasMatchingScheduledPayload(existingTrigger, targetAyah, expectedSignature = null) {
  const data = existingTrigger?.notification?.data;
  if (!data) return false;

  const baseMatches = data.kind === REMINDER_KIND
    && data.payloadVersion === REMINDER_PAYLOAD_VERSION
    && Number(data.ayahGlobalNumber) === targetAyah.globalNumber;

  if (!baseMatches) return false;
  if (expectedSignature !== null && data.scheduleSignature && data.scheduleSignature !== expectedSignature) {
    return false;
  }

  return true;
}

function getTriggerTimestamp(triggerEntry) {
  const ts = triggerEntry?.trigger?.timestamp;
  return typeof ts === 'number' && Number.isFinite(ts) ? ts : null;
}

export function computeSchedulePlan({
  nowMs = Date.now(),
  pausedDate = null,
  existingTriggers = [],
  targetAyah = null,
  settings = createDefaultAppSettings(),
}) {
  const resolvedSettings = { ...createDefaultAppSettings(), ...(settings || {}) };
  const normalizedTarget = normalizeAyahSnapshot(targetAyah);
  const triggers = Array.isArray(existingTriggers) ? existingTriggers : [];
  const pausedToday = isReminderPausedToday(pausedDate, nowMs);
  const allTriggerIds = triggers
    .map((entry) => entry?.notification?.id)
    .filter((id) => typeof id === 'string' && id.length > 0);

  if (!resolvedSettings.remindersEnabled) {
    return {
      mode: 'disabled',
      action: allTriggerIds.length > 0 ? 'disable' : 'noop',
      pausedToday,
      timestamp: null,
      timestamps: [],
      extraTriggerIds: allTriggerIds,
      scheduleSignature: null,
    };
  }

  const useSlotHorizon = resolvedSettings.reminderIntervalHours > 1 || resolvedSettings.activeHoursEnabled;
  const scheduleSignature = buildScheduleSignature(resolvedSettings);

  if (!normalizedTarget) {
    return {
      mode: useSlotHorizon ? 'slot-horizon' : 'repeating-hourly',
      action: 'noop',
      pausedToday,
      timestamp: null,
      timestamps: [],
      extraTriggerIds: allTriggerIds.filter((id) => (
        useSlotHorizon ? !id.startsWith(REMINDER_SLOT_PREFIX) : id !== HOURLY_TRIGGER_ID
      )),
      scheduleSignature,
    };
  }

  const tomorrowStartMs = getStartOfNextLocalDayMs(nowMs);

  if (useSlotHorizon) {
    const slotEntries = triggers
      .filter((entry) => {
        const id = entry?.notification?.id;
        return typeof id === 'string' && id.startsWith(REMINDER_SLOT_PREFIX);
      })
      .map((entry) => ({ entry, id: entry.notification.id, ts: getTriggerTimestamp(entry) }))
      .filter((item) => item.ts !== null)
      .sort((a, b) => a.ts - b.ts);

    const nonSlotIds = allTriggerIds.filter((id) => !id.startsWith(REMINDER_SLOT_PREFIX));
    const minValidTimestamp = pausedToday
      ? advanceToActiveWindow(tomorrowStartMs, resolvedSettings)
      : nowMs;

    const futureMatchingSlots = slotEntries.filter((item) => (
      item.ts > (pausedToday ? minValidTimestamp - 1 : nowMs)
      && item.entry?.notification?.data?.scheduleSignature === scheduleSignature
      && hasMatchingScheduledPayload(item.entry, normalizedTarget, scheduleSignature)
    ));

    const earliestExpected = computeScheduleSlots({
      nowMs,
      pausedDate,
      settings: resolvedSettings,
      count: 1,
    })[0];

    const hasValidLeadSlot = futureMatchingSlots.length >= MIN_SLOT_HORIZON_TO_KEEP
      && futureMatchingSlots[0].ts <= earliestExpected + SCHEDULE_DRIFT_TOLERANCE_MS;

    if (hasValidLeadSlot) {
      const keepIds = new Set(futureMatchingSlots.map((item) => item.id));
      return {
        mode: 'slot-horizon',
        action: 'keep',
        pausedToday,
        timestamp: futureMatchingSlots[0].ts,
        timestamps: futureMatchingSlots.map((item) => item.ts),
        extraTriggerIds: allTriggerIds.filter((id) => !keepIds.has(id)),
        scheduleSignature,
      };
    }

    const slots = computeScheduleSlots({
      nowMs,
      pausedDate,
      settings: resolvedSettings,
      count: MAX_SCHEDULED_SLOTS,
    });

    return {
      mode: 'slot-horizon',
      action: 'schedule-slots',
      pausedToday,
      timestamp: slots[0] ?? null,
      timestamps: slots,
      extraTriggerIds: [...allTriggerIds],
      scheduleSignature,
      nonSlotIds,
    };
  }

  const extraTriggerIds = allTriggerIds.filter((id) => id !== HOURLY_TRIGGER_ID);
  const existingHourly = triggers.find(
    (entry) => entry?.notification?.id === HOURLY_TRIGGER_ID
  );
  const existingTimestamp = getTriggerTimestamp(existingHourly);

  if (pausedToday) {
    const validTomorrowTimestamp = existingTimestamp !== null && existingTimestamp >= tomorrowStartMs
      ? existingTimestamp
      : tomorrowStartMs;

    if (
      existingTimestamp !== null
      && existingTimestamp >= tomorrowStartMs
      && hasMatchingScheduledPayload(existingHourly, normalizedTarget, scheduleSignature)
    ) {
      return {
        mode: 'repeating-hourly',
        action: 'keep',
        pausedToday: true,
        timestamp: existingTimestamp,
        timestamps: [existingTimestamp],
        extraTriggerIds,
        scheduleSignature,
      };
    }

    return {
      mode: 'repeating-hourly',
      action: 'schedule',
      pausedToday: true,
      timestamp: validTomorrowTimestamp,
      timestamps: [validTomorrowTimestamp],
      extraTriggerIds,
      scheduleSignature,
    };
  }

  const maxExpectedActiveTimestamp = nowMs + HOURLY_INTERVAL_MS + SCHEDULE_DRIFT_TOLERANCE_MS;
  const hasValidActiveTimestamp = existingTimestamp !== null
    && existingTimestamp > nowMs
    && existingTimestamp <= maxExpectedActiveTimestamp;

  if (hasValidActiveTimestamp) {
    if (hasMatchingScheduledPayload(existingHourly, normalizedTarget, scheduleSignature)) {
      return {
        mode: 'repeating-hourly',
        action: 'keep',
        pausedToday: false,
        timestamp: existingTimestamp,
        timestamps: [existingTimestamp],
        extraTriggerIds,
        scheduleSignature,
      };
    }

    return {
      mode: 'repeating-hourly',
      action: 'schedule',
      pausedToday: false,
      timestamp: existingTimestamp,
      timestamps: [existingTimestamp],
      extraTriggerIds,
      scheduleSignature,
    };
  }

  const nextTimestamp = nowMs + HOURLY_INTERVAL_MS;
  return {
    mode: 'repeating-hourly',
    action: 'schedule',
    pausedToday: false,
    timestamp: nextTimestamp,
    timestamps: [nextTimestamp],
    extraTriggerIds,
    scheduleSignature,
  };
}
