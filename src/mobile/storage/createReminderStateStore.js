export const REMINDER_STATE_KEY = '@balaghu/daily-reminder-state-v1';

const TOTAL_AYAHS = 6236;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class ReminderStateStorageError extends Error {
  constructor(message = 'تعذر قراءة حالة التذكيرات', options) {
    super(message, options);
    this.name = 'ReminderStateStorageError';
    this.code = 'REMINDER_STATE_STORAGE_FAILED';
  }
}

export function isValidAyahSnapshot(ayah) {
  return Boolean(
    ayah
    && typeof ayah === 'object'
    && Number.isInteger(ayah.globalNumber)
    && ayah.globalNumber >= 1
    && ayah.globalNumber <= TOTAL_AYAHS
    && typeof ayah.id === 'string'
    && ayah.id.length > 0
    && typeof ayah.surah === 'string'
    && ayah.surah.length > 0
    && typeof ayah.number === 'string'
    && ayah.number.length > 0
    && typeof ayah.reference === 'string'
    && ayah.reference.length > 0
    && typeof ayah.text === 'string'
    && ayah.text.length > 0
    && typeof ayah.tweetText === 'string'
    && ayah.tweetText.length > 0
  );
}

export function normalizeAyahSnapshot(ayah) {
  if (!isValidAyahSnapshot(ayah)) {
    return null;
  }

  return {
    id: ayah.id,
    globalNumber: ayah.globalNumber,
    surah: ayah.surah,
    number: ayah.number,
    reference: ayah.reference,
    text: ayah.text,
    tweetText: ayah.tweetText,
  };
}

function normalizeAvailableAyahs(ayahs) {
  if (!Array.isArray(ayahs)) {
    return [];
  }

  const seen = new Set();
  const normalized = [];

  for (const item of ayahs) {
    const clean = normalizeAyahSnapshot(item);
    if (clean && !seen.has(clean.globalNumber)) {
      seen.add(clean.globalNumber);
      normalized.push(clean);
    }
  }

  return normalized;
}

export function createDefaultReminderState() {
  return {
    pausedDate: null,
    availableAyahs: [],
    activeAyahGlobalNumber: null,
    nextTriggerAt: null,
  };
}

function normalizeReminderState(rawState) {
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    throw new ReminderStateStorageError();
  }

  const pausedDate = typeof rawState.pausedDate === 'string' && DATE_KEY_PATTERN.test(rawState.pausedDate)
    ? rawState.pausedDate
    : null;

  const availableAyahs = normalizeAvailableAyahs(rawState.availableAyahs);

  const activeAyahGlobalNumber = Number.isInteger(rawState.activeAyahGlobalNumber)
    && rawState.activeAyahGlobalNumber >= 1
    && rawState.activeAyahGlobalNumber <= TOTAL_AYAHS
    ? rawState.activeAyahGlobalNumber
    : null;

  const nextTriggerAt = typeof rawState.nextTriggerAt === 'number'
    && Number.isFinite(rawState.nextTriggerAt)
    && rawState.nextTriggerAt > 0
    ? rawState.nextTriggerAt
    : null;

  return {
    pausedDate,
    availableAyahs,
    activeAyahGlobalNumber,
    nextTriggerAt,
  };
}

export function createReminderStateStore(storage) {
  if (
    !storage
    || typeof storage.getItem !== 'function'
    || typeof storage.setItem !== 'function'
  ) {
    throw new TypeError('A compatible storage adapter is required');
  }

  let writeQueue = Promise.resolve();

  const load = async () => {
    try {
      const raw = await storage.getItem(REMINDER_STATE_KEY);
      if (raw === null) return createDefaultReminderState();
      return normalizeReminderState(JSON.parse(raw));
    } catch (error) {
      if (error instanceof ReminderStateStorageError) {
        throw error;
      }
      throw new ReminderStateStorageError(undefined, { cause: error });
    }
  };

  const update = (updater) => {
    const operation = writeQueue.then(async () => {
      let current;
      try {
        current = await load();
      } catch (error) {
        if (error instanceof ReminderStateStorageError) {
          current = createDefaultReminderState();
        } else {
          throw error;
        }
      }

      const next = normalizeReminderState(updater(current));

      try {
        await storage.setItem(REMINDER_STATE_KEY, JSON.stringify(next));
      } catch (error) {
        throw new ReminderStateStorageError('تعذر حفظ حالة التذكيرات', { cause: error });
      }

      return next;
    });

    writeQueue = operation.catch(() => undefined);
    return operation;
  };

  return {
    load,
    update,
    saveAvailableAyahs(ayahs) {
      const normalized = normalizeAvailableAyahs(ayahs);
      return update((current) => ({
        ...current,
        availableAyahs: normalized,
      }));
    },
    setActiveAyah(globalNumber) {
      const validNumber = Number.isInteger(globalNumber) && globalNumber >= 1 && globalNumber <= TOTAL_AYAHS
        ? globalNumber
        : null;
      return update((current) => ({
        ...current,
        activeAyahGlobalNumber: validNumber,
      }));
    },
    setScheduleState({ nextTriggerAt, activeAyahGlobalNumber, pausedDate }) {
      return update((current) => ({
        ...current,
        ...(nextTriggerAt !== undefined ? { nextTriggerAt } : {}),
        ...(activeAyahGlobalNumber !== undefined ? { activeAyahGlobalNumber } : {}),
        ...(pausedDate !== undefined ? { pausedDate } : {}),
      }));
    },
    pauseForDate(dateKey, nextTriggerAt = null, activeAyahGlobalNumber = undefined) {
      if (typeof dateKey !== 'string' || !DATE_KEY_PATTERN.test(dateKey)) {
        return Promise.reject(new TypeError('Invalid local date key'));
      }

      return update((current) => ({
        ...current,
        pausedDate: dateKey,
        nextTriggerAt,
        ...(activeAyahGlobalNumber !== undefined ? { activeAyahGlobalNumber } : {}),
      }));
    },
    clearPause() {
      return update((current) => ({
        ...current,
        pausedDate: null,
      }));
    },
  };
}
