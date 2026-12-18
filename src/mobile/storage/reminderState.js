import AsyncStorage from '@react-native-async-storage/async-storage';
import { createReminderStateStore } from './createReminderStateStore.js';

export const reminderState = createReminderStateStore(AsyncStorage);
