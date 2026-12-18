import { AppState, Linking, Platform } from 'react-native';
import notifee from 'react-native-notify-kit';
import { appSettings } from '../storage/appSettings.js';
import { publishedAyahs } from '../storage/publishedAyahs.js';
import { publishedHistory } from '../storage/publishedHistory.js';
import { reminderState } from '../storage/reminderState.js';
import { openXCompose } from '../utils/openXCompose.js';
import { createReminderController } from './createReminderController.js';

export const dailyAyahReminders = createReminderController({
  notifee,
  reminderStore: reminderState,
  publishedStore: publishedAyahs,
  historyStore: publishedHistory,
  settingsStore: appSettings,
  openCompose: openXCompose,
  openSystemSettings: () => Linking.openSettings(),
  appState: AppState,
  platform: Platform,
});
