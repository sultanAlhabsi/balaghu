import AsyncStorage from '@react-native-async-storage/async-storage';
import { createPublishedAyahsStore } from './createPublishedAyahsStore';

export const publishedAyahs = createPublishedAyahsStore(AsyncStorage);
