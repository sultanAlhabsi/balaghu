import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAppSettingsStore } from './createAppSettingsStore.js';

export const appSettings = createAppSettingsStore(AsyncStorage);
