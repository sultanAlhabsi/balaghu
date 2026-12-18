import AsyncStorage from '@react-native-async-storage/async-storage';
import { createPublishedHistoryStore } from './createPublishedHistoryStore.js';

export const publishedHistory = createPublishedHistoryStore(AsyncStorage);
