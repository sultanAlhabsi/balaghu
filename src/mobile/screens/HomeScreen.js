import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from '../components/AppIcon';
import AyahCard from '../components/AyahCard';
import Snackbar from '../components/Snackbar';
import SettingsScreen from './SettingsScreen';
import { dailyAyahReminders } from '../notifications/dailyAyahReminders';
import {
  AyahExhaustedError,
  fetchRandomAyahs,
} from '../services/quranApi';
import { publishAyah } from '../services/publishAyah';
import { widgetSync } from '../services/widgetSync';
import { appSettings } from '../storage/appSettings';
import { createDefaultAppSettings } from '../storage/createAppSettingsStore';
import { publishedAyahs } from '../storage/publishedAyahs';
import { publishedHistory } from '../storage/publishedHistory';
import { getTheme } from '../theme/colors';
import { typography } from '../theme/typography';
import { openXCompose } from '../utils/openXCompose';

export default function HomeScreen() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(createDefaultAppSettings);
  const settingsRef = useRef(settings);
  const resolvedThemeMode = settings.themePreference === 'system'
    ? (colorScheme === 'dark' ? 'dark' : 'light')
    : settings.themePreference;
  const theme = useMemo(
    () => getTheme(resolvedThemeMode, settings),
    [resolvedThemeMode, settings]
  );
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [displayedAyahs, setDisplayedAyahs] = useState([]);
  const displayedAyahsRef = useRef([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [snackbar, setSnackbar] = useState({ visible: false, message: '' });
  const [publishedGlobalNumbers, setPublishedGlobalNumbers] = useState(() => new Set());
  const publishedNumbers = useRef(new Set());
  const seenNumbers = useRef(new Set());
  const publishedNumbersLoaded = useRef(false);
  const requestId = useRef(0);
  const brandScale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    displayedAyahsRef.current = displayedAyahs;
  }, [displayedAyahs]);

  const syncWidgetSnapshot = useCallback((overrides = {}) => {
    widgetSync.sync({
      ayahs: overrides.ayahs ?? displayedAyahsRef.current,
      publishedNumbers: overrides.publishedNumbers ?? publishedNumbers.current,
      settings: overrides.settings ?? settingsRef.current,
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    Animated.sequence([
      Animated.timing(brandScale, {
        toValue: 1.08,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(brandScale, {
        toValue: 1,
        damping: 12,
        stiffness: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [brandScale]);

  const showSnackbar = useCallback((message) => {
    setSnackbar({ visible: true, message });
  }, []);

  const hideSnackbar = useCallback(() => {
    setSnackbar((current) => ({ ...current, visible: false }));
  }, []);

  const syncPublishedNumbersFromStore = useCallback(async () => {
    try {
      const storedNumbers = await publishedAyahs.load();
      const nextSet = new Set(storedNumbers);
      publishedNumbers.current = nextSet;
      publishedNumbersLoaded.current = true;
      setPublishedGlobalNumbers(nextSet);
    } catch {
      // Preserve existing in-memory published state if storage cannot be read.
    }
  }, []);

  const loadAyahs = useCallback(async ({
    isRefresh = false,
    count = settingsRef.current.homeAyahCount,
  } = {}) => {
    const activeRequest = requestId.current + 1;
    requestId.current = activeRequest;

    setDisplayedAyahs([]);
    setLoadError('');
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setInitialLoading(true);
    }

    try {
      if (!publishedNumbersLoaded.current) {
        const storedNumbers = await publishedAyahs.load();
        if (requestId.current !== activeRequest) return;

        const nextSet = new Set(storedNumbers);
        publishedNumbers.current = nextSet;
        publishedNumbersLoaded.current = true;
        setPublishedGlobalNumbers(nextSet);
      }

      const excludedNumbers = new Set([
        ...publishedNumbers.current,
        ...seenNumbers.current,
      ]);
      const nextAyahs = await fetchRandomAyahs({
        count,
        excludedNumbers,
      });

      if (requestId.current !== activeRequest) return;

      nextAyahs.forEach((ayah) => seenNumbers.current.add(ayah.globalNumber));
      setDisplayedAyahs(nextAyahs);
      dailyAyahReminders.syncAppAyahs(nextAyahs).catch(() => undefined);
      syncWidgetSnapshot({ ayahs: nextAyahs });
    } catch (error) {
      if (requestId.current !== activeRequest) return;

      setDisplayedAyahs([]);
      setLoadError(
        error instanceof AyahExhaustedError
          ? error.message
          : 'تعذّر تحميل الآيات'
      );
    } finally {
      if (requestId.current === activeRequest) {
        setInitialLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      let initialCount = settingsRef.current.homeAyahCount;
      try {
        const storedSettings = await appSettings.load();
        if (!active) return;
        settingsRef.current = storedSettings;
        setSettings(storedSettings);
        initialCount = storedSettings.homeAyahCount;
        syncWidgetSnapshot({ settings: storedSettings });
      } catch {
        // Fall back to default settings if preferences storage cannot be read.
      }

      if (active) {
        await loadAyahs({ count: initialCount });
      }
    };

    bootstrap();

    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [loadAyahs]);

  useEffect(() => {
    dailyAyahReminders.initialize().catch(() => undefined);

    const unsubscribePublished = dailyAyahReminders.onPublishedAyah((publishedItem) => {
      publishedNumbers.current.add(publishedItem.globalNumber);
      setPublishedGlobalNumbers(new Set(publishedNumbers.current));
      showSnackbar('تم حفظ الآية وإيقاف تذكيرات اليوم');
    });

    const reconcileWidgetAndStore = async () => {
      try {
        const syncedNumbers = await widgetSync.consumePendingPublished();
        if (syncedNumbers.length > 0) {
          await syncPublishedNumbersFromStore();
          await dailyAyahReminders.onInAppAyahPublished().catch(() => undefined);
          syncWidgetSnapshot();
          return;
        }
      } catch {
        // Ignore transient widget bridge sync failures.
      }
      syncPublishedNumbersFromStore().catch(() => undefined);
    };

    reconcileWidgetAndStore();

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        reconcileWidgetAndStore();
      }
    });

    return () => {
      unsubscribePublished();
      appStateSubscription.remove();
      dailyAyahReminders.dispose();
    };
  }, [showSnackbar, syncPublishedNumbersFromStore, syncWidgetSnapshot]);

  const refreshAyahs = useCallback(() => {
    if (refreshing || initialLoading) return;
    loadAyahs({ isRefresh: true, count: settingsRef.current.homeAyahCount });
  }, [initialLoading, loadAyahs, refreshing]);

  const postAyah = useCallback(async (ayah) => {
    await publishAyah({
      ayah,
      store: publishedAyahs,
      historyStore: publishedHistory,
      openCompose: openXCompose,
    });
    publishedNumbers.current.add(ayah.globalNumber);
    setPublishedGlobalNumbers(new Set(publishedNumbers.current));
    dailyAyahReminders.onInAppAyahPublished().catch(() => undefined);
    syncWidgetSnapshot();
    showSnackbar('تم حفظ الآية ضمن المنشورات');
  }, [showSnackbar, syncWidgetSnapshot]);

  const updateAppSettings = useCallback(async (partial) => {
    const previousCount = settingsRef.current.homeAyahCount;
    try {
      const updated = await appSettings.updateSettings(partial);
      settingsRef.current = updated;
      setSettings(updated);
      syncWidgetSnapshot({ settings: updated });

      if (
        partial.themePreference !== undefined
        || partial.themePreset !== undefined
        || partial.customAccentColor !== undefined
      ) {
        dailyAyahReminders.onInAppAyahPublished().catch(() => undefined);
      }

      if (
        partial.homeAyahCount !== undefined
        && updated.homeAyahCount !== previousCount
      ) {
        if (updated.homeAyahCount < displayedAyahs.length) {
          const trimmed = displayedAyahs.slice(0, updated.homeAyahCount);
          setDisplayedAyahs(trimmed);
          dailyAyahReminders.syncAppAyahs(trimmed).catch(() => undefined);
        } else {
          loadAyahs({ count: updated.homeAyahCount });
        }
      }
    } catch {
      showSnackbar('تعذر حفظ الإعدادات');
    }
  }, [displayedAyahs, loadAyahs, showSnackbar, syncWidgetSnapshot]);

  const refreshWidget = useCallback(async () => {
    try {
      await widgetSync.refreshNow();
      showSnackbar('تم تحديث آية الويدجيت');
    } catch {
      showSnackbar('تعذر تحديث الويدجيت');
    }
  }, [showSnackbar]);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <StatusBar style={resolvedThemeMode === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 96 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refreshAyahs}
              colors={[theme.accent]}
              tintColor={theme.accent}
              progressBackgroundColor={theme.card}
              title="جاري تحديث الآيات"
              titleColor={theme.mutedText}
            />
          }
        >
          <View style={styles.content}>
            <View style={styles.header}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="فتح الإعدادات"
                onPress={() => setSettingsVisible(true)}
                style={({ pressed }) => [
                  styles.settingsButton,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <AppIcon name="settings" size={21} color={theme.accent} />
              </Pressable>
              <View style={styles.headerText}>
                <Text style={[styles.kicker, { color: theme.accent }]}>آيات اليوم</Text>
                <Text style={[styles.title, { color: theme.text }]}>بلغوا عني ولو آية</Text>
                <Text style={[styles.subtitle, { color: theme.mutedText }]}>
                  آيات جاهزة للنسخ والمشاركة
                </Text>
              </View>
              <Animated.View
                style={[
                  styles.brandMark,
                  { backgroundColor: theme.brandSurface },
                  { transform: [{ scale: brandScale }] },
                ]}
              >
                <AppIcon name="auto-stories" size={24} color={theme.accent} />
              </Animated.View>
            </View>

            <View style={styles.cards}>
              {initialLoading ? (
                <View style={styles.stateContainer}>
                  <ActivityIndicator size="large" color={theme.accent} />
                  <Text style={[styles.stateText, { color: theme.mutedText }]}>
                    جاري تحميل الآيات
                  </Text>
                </View>
              ) : loadError ? (
                <View style={styles.stateContainer}>
                  <AppIcon name="cloud-off" size={38} color={theme.mutedText} />
                  <Text style={[styles.stateText, { color: theme.text }]}>{loadError}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="إعادة محاولة تحميل الآيات"
                    onPress={() => loadAyahs()}
                    style={({ pressed }) => [
                      styles.retryButton,
                      {
                        backgroundColor: theme.accent,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.retryButtonText, { color: theme.accentText }]}>
                      إعادة المحاولة
                    </Text>
                  </Pressable>
                </View>
              ) : displayedAyahs.map((ayah, index) => (
                <AyahCard
                  key={ayah.id}
                  ayah={ayah}
                  index={index}
                  theme={theme}
                  ayahFontSize={settings.ayahFontSize}
                  isPublished={publishedGlobalNumbers.has(ayah.globalNumber)}
                  onCopied={() => showSnackbar('تم نسخ الآية')}
                  onError={showSnackbar}
                  onPost={postAyah}
                />
              ))}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      {settingsVisible ? (
        <SettingsScreen
          theme={theme}
          systemColorScheme={colorScheme === 'dark' ? 'dark' : 'light'}
          settings={settings}
          onUpdateSettings={updateAppSettings}
          onRefreshWidget={refreshWidget}
          onClose={() => setSettingsVisible(false)}
          onShowMessage={showSnackbar}
          publishedNumbers={publishedGlobalNumbers}
          reminderController={dailyAyahReminders}
        />
      ) : null}

      <Snackbar
        visible={snackbar.visible}
        message={snackbar.message}
        theme={theme}
        onHide={hideSnackbar}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 30,
  },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  header: {
    paddingTop: 16,
    paddingBottom: 20,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
  },
  brandMark: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    alignItems: 'flex-end',
  },
  kicker: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  title: {
    marginTop: 5,
    fontFamily: typography.fonts.bold,
    fontSize: 28,
    lineHeight: 36,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  subtitle: {
    marginTop: 5,
    maxWidth: 420,
    fontFamily: typography.fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  cards: {
    gap: 12,
  },
  stateContainer: {
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 24,
  },
  stateText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 16,
    lineHeight: 25,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  retryButton: {
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  retryButtonText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 15,
    lineHeight: 22,
  },
});
