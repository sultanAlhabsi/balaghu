import notifee from 'react-native-notify-kit';
import { dailyAyahReminders } from './dailyAyahReminders.js';

let registered = false;

export function registerBackgroundNotificationHandler() {
  if (registered) return;
  registered = true;

  notifee.onBackgroundEvent(async (event) => {
    await dailyAyahReminders.handleNotificationEvent(event);
  });
}
