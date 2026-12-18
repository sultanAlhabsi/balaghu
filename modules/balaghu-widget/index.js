import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const nativeModule = Platform.OS === 'android'
  ? requireOptionalNativeModule('BalaghuWidget')
  : null;

export async function syncWidgetState(payload) {
  if (!nativeModule || typeof nativeModule.syncStateAsync !== 'function') {
    return false;
  }
  return nativeModule.syncStateAsync(JSON.stringify(payload));
}

export async function refreshWidgetNow() {
  if (!nativeModule || typeof nativeModule.refreshNowAsync !== 'function') {
    return false;
  }
  return nativeModule.refreshNowAsync();
}

export async function consumePendingPublishedAyahs() {
  if (!nativeModule || typeof nativeModule.consumePendingPublishedAsync !== 'function') {
    return [];
  }
  const raw = await nativeModule.consumePendingPublishedAsync();
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
