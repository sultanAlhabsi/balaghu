import {
  DEFAULT_CUSTOM_ACCENT,
  DEFAULT_THEME_PRESET,
  THEME_PRESET_IDS,
  normalizeHexColor,
} from '../theme/colors.js';

export const APP_SETTINGS_KEY = '@balaghu/app-settings-v1';

export const THEME_PREFERENCES = Object.freeze(['system', 'light', 'dark']);
export const THEME_PRESET_OPTIONS = Object.freeze([...THEME_PRESET_IDS, 'custom']);
export const AYAH_FONT_SIZES = Object.freeze(['small', 'medium', 'large']);
export const HOME_AYAH_COUNTS = Object.freeze([3, 5]);
export const REMINDER_INTERVAL_OPTIONS = Object.freeze([1, 2, 3]);
export const WIDGET_UPDATE_INTERVAL_OPTIONS = Object.freeze([1, 6, 24]);

export class AppSettingsStorageError extends Error {
  constructor(message = 'تعذر قراءة أو حفظ إعدادات التطبيق', options) {
    super(message, options);
    this.name = 'AppSettingsStorageError';
    this.code = 'APP_SETTINGS_STORAGE_FAILED';
  }
}

export function createDefaultAppSettings() {
  return {
    themePreference: 'system',
    themePreset: DEFAULT_THEME_PRESET,
    customAccentColor: DEFAULT_CUSTOM_ACCENT,
    ayahFontSize: 'medium',
    homeAyahCount: 3,
    remindersEnabled: true,
    reminderIntervalHours: 1,
    activeHoursEnabled: false,
    activeStartHour: 8,
    activeEndHour: 22,
    widgetUpdateHours: 6,
  };
}

function isValidHour(value) {
  return Number.isInteger(value) && value >= 0 && value <= 23;
}

export function normalizeAppSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppSettingsStorageError();
  }

  const defaults = createDefaultAppSettings();
  const normalizedCustomColor = normalizeHexColor(raw.customAccentColor);

  return {
    themePreference: THEME_PREFERENCES.includes(raw.themePreference)
      ? raw.themePreference
      : defaults.themePreference,
    themePreset: THEME_PRESET_OPTIONS.includes(raw.themePreset)
      ? raw.themePreset
      : defaults.themePreset,
    customAccentColor: normalizedCustomColor || defaults.customAccentColor,
    ayahFontSize: AYAH_FONT_SIZES.includes(raw.ayahFontSize)
      ? raw.ayahFontSize
      : defaults.ayahFontSize,
    homeAyahCount: HOME_AYAH_COUNTS.includes(raw.homeAyahCount)
      ? raw.homeAyahCount
      : defaults.homeAyahCount,
    remindersEnabled: typeof raw.remindersEnabled === 'boolean'
      ? raw.remindersEnabled
      : defaults.remindersEnabled,
    reminderIntervalHours: REMINDER_INTERVAL_OPTIONS.includes(raw.reminderIntervalHours)
      ? raw.reminderIntervalHours
      : defaults.reminderIntervalHours,
    activeHoursEnabled: typeof raw.activeHoursEnabled === 'boolean'
      ? raw.activeHoursEnabled
      : defaults.activeHoursEnabled,
    activeStartHour: isValidHour(raw.activeStartHour)
      ? raw.activeStartHour
      : defaults.activeStartHour,
    activeEndHour: isValidHour(raw.activeEndHour)
      ? raw.activeEndHour
      : defaults.activeEndHour,
    widgetUpdateHours: WIDGET_UPDATE_INTERVAL_OPTIONS.includes(raw.widgetUpdateHours)
      ? raw.widgetUpdateHours
      : defaults.widgetUpdateHours,
  };
}

/**
 * Serialized AsyncStorage adapter for persistent user preferences.
 */
export function createAppSettingsStore(storage) {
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
      const raw = await storage.getItem(APP_SETTINGS_KEY);
      if (raw === null) return createDefaultAppSettings();
      return normalizeAppSettings(JSON.parse(raw));
    } catch (error) {
      if (error instanceof AppSettingsStorageError) {
        throw error;
      }
      throw new AppSettingsStorageError(undefined, { cause: error });
    }
  };

  const update = (updater) => {
    if (typeof updater !== 'function') {
      return Promise.reject(new TypeError('Settings updater must be a function'));
    }

    const operation = writeQueue.then(async () => {
      let current;
      try {
        current = await load();
      } catch (error) {
        if (error instanceof AppSettingsStorageError) {
          current = createDefaultAppSettings();
        } else {
          throw error;
        }
      }

      const next = normalizeAppSettings(updater(current));

      try {
        await storage.setItem(APP_SETTINGS_KEY, JSON.stringify(next));
      } catch (error) {
        throw new AppSettingsStorageError('تعذر حفظ إعدادات التطبيق', { cause: error });
      }

      return next;
    });

    writeQueue = operation.catch(() => undefined);
    return operation;
  };

  return {
    load,
    update,
    updateSettings(partial) {
      if (!partial || typeof partial !== 'object' || Array.isArray(partial)) {
        return Promise.reject(new TypeError('Partial settings object is required'));
      }
      return update((current) => ({ ...current, ...partial }));
    },
    reset() {
      return update(() => createDefaultAppSettings());
    },
  };
}
