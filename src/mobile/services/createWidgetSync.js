import { getTheme } from '../theme/colors.js';
import { normalizeAyahSnapshot } from '../storage/createReminderStateStore.js';
import { createDefaultAppSettings } from '../storage/createAppSettingsStore.js';

function pickWidgetPalette(theme) {
  return {
    background: theme.background,
    card: theme.card,
    cardMuted: theme.cardMuted,
    brandSurface: theme.brandSurface,
    border: theme.border,
    subtleBorder: theme.subtleBorder,
    text: theme.text,
    mutedText: theme.mutedText,
    accent: theme.accent,
    accentText: theme.accentText,
  };
}

export function buildWidgetSyncPayload({
  ayahs = [],
  publishedNumbers = [],
  settings = createDefaultAppSettings(),
} = {}) {
  const validAyahs = Array.isArray(ayahs)
    ? ayahs
        .map(normalizeAyahSnapshot)
        .filter((item) => item && item.tweetText.length <= 280)
    : [];

  const cleanPublished = [...new Set(
    [...(publishedNumbers || [])]
      .map(Number)
      .filter((num) => Number.isInteger(num) && num >= 1 && num <= 6236)
  )];

  const mergedSettings = { ...createDefaultAppSettings(), ...(settings || {}) };

  return {
    ayahs: validAyahs,
    publishedNumbers: cleanPublished,
    widgetUpdateHours: mergedSettings.widgetUpdateHours,
    theme: {
      themePreference: mergedSettings.themePreference,
      light: pickWidgetPalette(getTheme('light', mergedSettings)),
      dark: pickWidgetPalette(getTheme('dark', mergedSettings)),
    },
  };
}

export async function reconcileWidgetPublishedAyahs({
  pendingAyahs = [],
  publishedStore,
  historyStore = null,
} = {}) {
  if (!Array.isArray(pendingAyahs) || pendingAyahs.length === 0) {
    return [];
  }

  const syncedNumbers = [];
  for (const raw of pendingAyahs) {
    const clean = normalizeAyahSnapshot(raw);
    if (!clean) continue;

    if (publishedStore && typeof publishedStore.add === 'function') {
      await publishedStore.add(clean.globalNumber);
    }
    if (historyStore && typeof historyStore.upsert === 'function') {
      await historyStore.upsert(clean);
    }
    syncedNumbers.push(clean.globalNumber);
  }

  return syncedNumbers;
}

export function createWidgetSyncService({
  bridge,
  publishedStore,
  historyStore = null,
}) {
  const sync = async ({ ayahs = [], publishedNumbers = [], settings }) => {
    if (!bridge || typeof bridge.syncWidgetState !== 'function') {
      return false;
    }
    const payload = buildWidgetSyncPayload({ ayahs, publishedNumbers, settings });
    return bridge.syncWidgetState(payload);
  };

  const refreshNow = async () => {
    if (!bridge || typeof bridge.refreshWidgetNow !== 'function') {
      return false;
    }
    return bridge.refreshWidgetNow();
  };

  const consumePendingPublished = async () => {
    if (!bridge || typeof bridge.consumePendingPublishedAyahs !== 'function') {
      return [];
    }
    const pendingAyahs = await bridge.consumePendingPublishedAyahs();
    return reconcileWidgetPublishedAyahs({
      pendingAyahs,
      publishedStore,
      historyStore,
    });
  };

  return {
    sync,
    refreshNow,
    consumePendingPublished,
  };
}
