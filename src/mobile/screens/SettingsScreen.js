import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from '../components/AppIcon';
import ColorCustomizer from '../components/ColorCustomizer';
import PublishedHistoryView from '../components/PublishedHistoryView';
import { AUTHORIZATION_STATUS } from '../notifications/reminderPlanner';
import { fetchAyahByGlobalNumber } from '../services/quranApi';
import { publishedHistory } from '../storage/publishedHistory';
import { DEFAULT_CUSTOM_ACCENT, DEFAULT_THEME_PRESET, getTheme } from '../theme/colors';
import { typography } from '../theme/typography';
import {
  formatArabicHour,
  formatNextTriggerLabel,
  stepHourSafe,
  toArabicDigits,
} from '../utils/arabicFormat';
import { openXCompose } from '../utils/openXCompose';

const THEME_OPTIONS = [
  { value: 'dark', label: 'داكن', icon: 'dark-mode' },
  { value: 'light', label: 'فاتح', icon: 'light-mode' },
  { value: 'system', label: 'تلقائي', icon: 'brightness-auto' },
];

const FONT_SIZE_OPTIONS = [
  { value: 'large', label: 'كبير' },
  { value: 'medium', label: 'متوسط' },
  { value: 'small', label: 'صغير' },
];

const AYAH_COUNT_OPTIONS = [
  { value: 5, label: '٥ آيات' },
  { value: 3, label: '٣ آيات' },
];

const INTERVAL_OPTIONS = [
  { value: 3, label: 'كل ٣ ساعات' },
  { value: 2, label: 'كل ساعتين' },
  { value: 1, label: 'كل ساعة' },
];

const WIDGET_INTERVAL_OPTIONS = [
  { value: 24, label: 'يوميًا' },
  { value: 6, label: 'كل ٦ ساعات' },
  { value: 1, label: 'كل ساعة' },
];

function SegmentedRow({ options, value, onChange, theme }) {
  return (
    <View style={styles.segmentRow}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) {
                onChange(option.value);
              }
            }}
            style={({ pressed }) => [
              styles.segmentPill,
              {
                backgroundColor: selected ? theme.brandSurface : theme.button,
                borderColor: selected ? theme.accent : theme.buttonBorder,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            {option.icon ? (
              <AppIcon
                name={option.icon}
                size={16}
                color={selected ? theme.accent : theme.mutedText}
              />
            ) : null}
            <Text
              style={[
                styles.segmentLabel,
                { color: selected ? theme.accent : theme.buttonText },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function HourStepperBox({ label, hour, onStep, theme }) {
  return (
    <View
      style={[
        styles.stepperBox,
        { backgroundColor: theme.cardMuted, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.stepperTitle, { color: theme.mutedText }]}>{label}</Text>
      <View style={styles.stepperControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`إنقاص ${label}`}
          onPress={() => onStep(-1)}
          style={({ pressed }) => [
            styles.stepBtn,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <AppIcon name="remove" size={18} color={theme.text} />
        </Pressable>

        <Text style={[styles.stepperValue, { color: theme.text }]}>
          {formatArabicHour(hour)}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`زيادة ${label}`}
          onPress={() => onStep(1)}
          style={({ pressed }) => [
            styles.stepBtn,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <AppIcon name="add" size={18} color={theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

function SectionCard({ title, subtitle, theme, children }) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          shadowColor: theme.shadow,
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.cardSubtitle, { color: theme.mutedText }]}>{subtitle}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function getPermissionPresentation(diagnostics) {
  if (!diagnostics) {
    return {
      tone: 'muted',
      badge: 'جاري الفحص...',
      icon: 'notifications-none',
      description: 'يتم التحقق من حالة صلاحيات الإشعارات على جهازك.',
      actionType: null,
    };
  }

  if (!diagnostics.authorized) {
    const isUndetermined = diagnostics.authorizationStatus === AUTHORIZATION_STATUS.NOT_DETERMINED;
    return {
      tone: 'warning',
      badge: isUndetermined ? 'تحتاج موافقة' : 'معطّلة',
      icon: 'notifications-off',
      description: isUndetermined
        ? 'لم يُمنح إذن الإشعارات بعد. يمكنك تفعيله الآن لتصلك التذكيرات والاختبارات.'
        : 'صلاحية الإشعارات معطّلة من إعدادات الجهاز. انتقل لإعدادات التطبيق وفعّل السماح بالإشعارات.',
      actionType: isUndetermined ? 'request' : 'open-settings',
      actionLabel: isUndetermined ? 'السماح بالإشعارات' : 'فتح إعدادات الجهاز',
    };
  }

  if (diagnostics.channelBlocked) {
    return {
      tone: 'warning',
      badge: 'القناة محجوبة',
      icon: 'notifications-paused',
      description: 'قناة «تذكير الآيات اليومي» معطّلة في إعدادات إشعارات Android. فعّل القناة لتظهر الإشعارات.',
      actionType: 'open-settings',
      actionLabel: 'فتح إعدادات القناة',
    };
  }

  return {
    tone: 'ok',
    badge: 'مفعّلة وجاهزة',
    icon: 'notifications-active',
    description: 'صلاحيات الإشعارات مفعّلة بالكامل، وجاهزة لاستقبال التذكيرات اليومية والإشعار التجريبي.',
    actionType: null,
  };
}

export default function SettingsScreen({
  systemColorScheme,
  settings,
  onUpdateSettings,
  onRefreshWidget,
  onClose,
  onShowMessage,
  publishedNumbers,
  reminderController,
}) {
  const insets = useSafeAreaInsets();
  const [activeView, setActiveView] = useState('main');
  const [diagnostics, setDiagnostics] = useState(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [resumingReminders, setResumingReminders] = useState(false);
  const [savingAppearance, setSavingAppearance] = useState(false);
  const [refreshingWidget, setRefreshingWidget] = useState(false);
  const [draftAppearance, setDraftAppearance] = useState(() => ({
    themePreference: settings.themePreference,
    themePreset: settings.themePreset,
    customAccentColor: settings.customAccentColor,
  }));

  const hasAppearanceChanges = (
    draftAppearance.themePreference !== settings.themePreference
    || draftAppearance.themePreset !== settings.themePreset
    || draftAppearance.customAccentColor !== settings.customAccentColor
  );

  const draftResolvedMode = draftAppearance.themePreference === 'system'
    ? systemColorScheme
    : draftAppearance.themePreference;

  const theme = useMemo(
    () => getTheme(draftResolvedMode, draftAppearance),
    [draftResolvedMode, draftAppearance]
  );

  const handleApplyAppearance = async () => {
    if (savingAppearance || !hasAppearanceChanges) return;
    setSavingAppearance(true);
    try {
      await onUpdateSettings(draftAppearance);
      onShowMessage('تم اعتماد المظهر والألوان');
    } finally {
      setSavingAppearance(false);
    }
  };

  const handleDiscardAppearance = () => {
    setDraftAppearance({
      themePreference: settings.themePreference,
      themePreset: settings.themePreset,
      customAccentColor: settings.customAccentColor,
    });
  };

  const handleRefreshWidgetNow = async () => {
    if (refreshingWidget || typeof onRefreshWidget !== 'function') return;
    setRefreshingWidget(true);
    try {
      await onRefreshWidget();
    } finally {
      setRefreshingWidget(false);
    }
  };

  const entranceOpacity = useRef(new Animated.Value(0)).current;
  const entranceShift = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(entranceOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(entranceShift, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [entranceOpacity, entranceShift]);

  const refreshDiagnostics = useCallback(async () => {
    try {
      const snapshot = await reminderController.getDiagnostics();
      setDiagnostics(snapshot);
    } catch {
      // Keep previous diagnostics snapshot if query fails momentarily.
    }
  }, [reminderController]);

  useEffect(() => {
    refreshDiagnostics();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshDiagnostics();
      }
    });

    return () => {
      sub.remove();
    };
  }, [refreshDiagnostics]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeView === 'history') {
        setActiveView('main');
        return true;
      }
      onClose();
      return true;
    });

    return () => subscription.remove();
  }, [activeView, onClose]);

  const handleBackPress = () => {
    if (activeView === 'history') {
      setActiveView('main');
      return;
    }
    onClose();
  };

  const handleReminderSettingChange = async (partial) => {
    await onUpdateSettings(partial);
    await reminderController.applyReminderSettings(partial);
    await refreshDiagnostics();
  };

  const handleSendTest = async () => {
    if (sendingTest) return;
    setSendingTest(true);
    try {
      const result = await reminderController.sendTestNotification();
      await refreshDiagnostics();

      if (result?.sent) {
        onShowMessage('تم إرسال الإشعار التجريبي دون تعديل مواعيد التذكير');
      } else if (result?.reason === 'channel-blocked') {
        onShowMessage('قناة الإشعارات معطّلة؛ فعّلها من إعدادات الجهاز أولًا');
      } else {
        onShowMessage('يرجى تفعيل صلاحية الإشعارات من إعدادات الجهاز أولًا');
      }
    } catch {
      onShowMessage('تعذر إرسال الإشعار التجريبي');
    } finally {
      setSendingTest(false);
    }
  };

  const handlePermissionAction = async (actionType) => {
    try {
      if (actionType === 'request') {
        const res = await reminderController.requestNotificationPermission();
        await refreshDiagnostics();
        onShowMessage(
          res?.granted ? 'تم تفعيل صلاحية الإشعارات بنجاح' : 'يرجى تفعيل الإشعارات من إعدادات الجهاز'
        );
      } else {
        await reminderController.openSystemNotificationSettings();
      }
    } catch {
      onShowMessage('تعذر فتح إعدادات الجهاز');
    }
  };

  const handleResumeToday = async () => {
    if (resumingReminders) return;
    setResumingReminders(true);
    try {
      await reminderController.resumeRemindersToday();
      await refreshDiagnostics();
      onShowMessage('تم استئناف التذكيرات اليومية لبقية اليوم');
    } catch {
      onShowMessage('تعذر استئناف التذكيرات');
    } finally {
      setResumingReminders(false);
    }
  };

  const previewMetrics = typography.ayahSizes[settings.ayahFontSize] || typography.ayahSizes.medium;
  const permissionInfo = getPermissionPresentation(diagnostics);
  const nextLabel = formatNextTriggerLabel(diagnostics?.nextTriggerAt);
  const resolvedSystemLabel = systemColorScheme === 'dark' ? 'الداكن' : 'الفاتح';

  let reminderStatusText = 'التذكيرات اليومية مفعّلة';
  if (!settings.remindersEnabled) {
    reminderStatusText = 'التذكيرات اليومية متوقفة من الإعدادات';
  } else if (diagnostics && !diagnostics.authorized) {
    reminderStatusText = 'بانتظار السماح بصلاحية الإشعارات لتشغيل الجدول';
  } else if (diagnostics?.pausedToday) {
    reminderStatusText = nextLabel
      ? `متوقفة لبقية اليوم بعد النشر • تُستأنف ${nextLabel}`
      : 'متوقفة لبقية اليوم بعد النشر';
  } else if (nextLabel) {
    reminderStatusText = `نشطة • الإشعار القادم ${nextLabel}`;
  }

  return (
    <Animated.View
      style={[
        styles.overlayRoot,
        {
          backgroundColor: theme.background,
          opacity: entranceOpacity,
          transform: [{ translateY: entranceShift }],
        },
      ]}
    >
      <StatusBar style={draftResolvedMode === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + (hasAppearanceChanges ? 116 : 44) },
          ]}
        >
          <View style={styles.content}>
            <View style={styles.header}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={activeView === 'history' ? 'العودة إلى الإعدادات' : 'إغلاق الإعدادات'}
                onPress={handleBackPress}
                style={({ pressed }) => [
                  styles.backButton,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <AppIcon
                  name={activeView === 'history' ? 'arrow-forward' : 'close'}
                  size={21}
                  color={theme.accent}
                />
              </Pressable>

              <View style={styles.headerText}>
                <Text style={[styles.kicker, { color: theme.accent }]}>
                  {activeView === 'history' ? 'الإعدادات • الأرشيف' : 'بلغوا عني ولو آية'}
                </Text>
                <Text style={[styles.title, { color: theme.text }]}>
                  {activeView === 'history' ? 'سجل المنشورات' : 'الإعدادات'}
                </Text>
                <Text style={[styles.subtitle, { color: theme.mutedText }]}>
                  {activeView === 'history'
                    ? `${toArabicDigits(publishedNumbers.size)} آيات محفوظة للنسخ وإعادة النشر`
                    : 'المظهر، الألوان، الويدجيت، التذكيرات، وسجل المنشورات'}
                </Text>
              </View>

              <View style={[styles.brandMark, { backgroundColor: theme.brandSurface }]}>
                <AppIcon
                  name={activeView === 'history' ? 'history' : 'tune'}
                  size={24}
                  color={theme.accent}
                />
              </View>
            </View>

            {activeView === 'history' ? (
              <PublishedHistoryView
                theme={theme}
                ayahFontSize={settings.ayahFontSize}
                publishedNumbers={publishedNumbers}
                historyStore={publishedHistory}
                lookupAyah={fetchAyahByGlobalNumber}
                openCompose={openXCompose}
                onCopied={onShowMessage}
                onError={onShowMessage}
              />
            ) : (
              <View style={styles.sections}>
                <SectionCard
                  title="المظهر والألوان"
                  subtitle={
                    draftAppearance.themePreference === 'system'
                      ? `يتبع إعدادات الجهاز (حاليًا: ${resolvedSystemLabel}) • معاينة مباشرة`
                      : 'اختر السمة واللون المفضل — تُعرض المعاينة فورًا قبل الاعتماد'
                  }
                  theme={theme}
                >
                  <SegmentedRow
                    options={THEME_OPTIONS}
                    value={draftAppearance.themePreference}
                    onChange={(nextTheme) => setDraftAppearance((current) => ({
                      ...current,
                      themePreference: nextTheme,
                    }))}
                    theme={theme}
                  />

                  <ColorCustomizer
                    theme={theme}
                    resolvedScheme={draftResolvedMode}
                    themePreset={draftAppearance.themePreset}
                    customAccentColor={draftAppearance.customAccentColor}
                    onSelectPreset={(presetId) => setDraftAppearance((current) => ({
                      ...current,
                      themePreset: presetId,
                    }))}
                    onChangeCustomColor={(hex) => setDraftAppearance((current) => ({
                      ...current,
                      themePreset: 'custom',
                      customAccentColor: hex,
                    }))}
                    onResetDefault={() => setDraftAppearance((current) => ({
                      ...current,
                      themePreset: DEFAULT_THEME_PRESET,
                      customAccentColor: DEFAULT_CUSTOM_ACCENT,
                    }))}
                  />
                </SectionCard>

                <SectionCard
                  title="عرض الآيات"
                  subtitle="ضبط حجم النص القرآني وعدد البطاقات في الشاشة الرئيسية"
                  theme={theme}
                >
                  <Text style={[styles.subLabel, { color: theme.mutedText }]}>
                    حجم خط الآية
                  </Text>
                  <SegmentedRow
                    options={FONT_SIZE_OPTIONS}
                    value={settings.ayahFontSize}
                    onChange={(nextSize) => onUpdateSettings({ ayahFontSize: nextSize })}
                    theme={theme}
                  />

                  <View
                    style={[
                      styles.previewBox,
                      { backgroundColor: theme.cardMuted, borderColor: theme.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.previewAyah,
                        {
                          color: theme.text,
                          fontSize: previewMetrics.fontSize,
                          lineHeight: previewMetrics.lineHeight,
                        },
                      ]}
                    >
                      ﴿ وَقُل رَّبِّ زِدْنِي عِلْمًا ﴾
                    </Text>
                  </View>

                  <Text style={[styles.subLabel, { color: theme.mutedText }]}>
                    عدد الآيات في الرئيسية
                  </Text>
                  <SegmentedRow
                    options={AYAH_COUNT_OPTIONS}
                    value={settings.homeAyahCount}
                    onChange={(nextCount) => onUpdateSettings({ homeAyahCount: nextCount })}
                    theme={theme}
                  />
                </SectionCard>

                {Platform.OS === 'android' ? (
                  <SectionCard
                    title="ويدجيت الشاشة الرئيسية"
                    subtitle="تخصيص وتيرة التحديث التلقائي للآية المعروضة في الويدجيت"
                    theme={theme}
                  >
                    <Text style={[styles.subLabel, { color: theme.mutedText }]}>
                      التحديث التلقائي للويدجيت
                    </Text>
                    <SegmentedRow
                      options={WIDGET_INTERVAL_OPTIONS}
                      value={settings.widgetUpdateHours}
                      onChange={(hours) => onUpdateSettings({ widgetUpdateHours: hours })}
                      theme={theme}
                    />

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="تحديث آية الويدجيت الآن"
                      disabled={refreshingWidget}
                      onPress={handleRefreshWidgetNow}
                      style={({ pressed }) => [
                        styles.secondaryActionBtn,
                        styles.fullWidthBtn,
                        {
                          backgroundColor: theme.button,
                          borderColor: theme.buttonBorder,
                          opacity: refreshingWidget ? 0.6 : pressed ? 0.74 : 1,
                        },
                      ]}
                    >
                      <AppIcon name="refresh" size={18} color={theme.accent} />
                      <Text style={[styles.secondaryActionText, { color: theme.text }]}>
                        {refreshingWidget ? 'جاري التحديث...' : 'تحديث آية الويدجيت الآن'}
                      </Text>
                    </Pressable>

                    <Text style={[styles.platformNote, { color: theme.mutedText }]}>
                      أضف ويدجيت «آية من بلغوا» من الشاشة الرئيسية لهاتفك؛ تتكيف تلقائيًا مع الحجم والوضع الليلي ولون التطبيق.
                    </Text>
                  </SectionCard>
                ) : null}

                <SectionCard
                  title="التذكيرات اليومية"
                  subtitle="جدولة تذكير دوري بالآية الأولى وتخصيص أوقاته"
                  theme={theme}
                >
                  <View style={styles.switchRow}>
                    <Switch
                      value={settings.remindersEnabled}
                      onValueChange={(enabled) => handleReminderSettingChange({ remindersEnabled: enabled })}
                      trackColor={{ false: theme.border, true: theme.accent }}
                      thumbColor={theme.card}
                      accessibilityLabel="تفعيل التذكيرات اليومية"
                    />
                    <Text style={[styles.rowLabel, { color: theme.text }]}>
                      تفعيل التذكيرات اليومية
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBox,
                      {
                        backgroundColor: diagnostics?.pausedToday
                          ? theme.brandSurface
                          : theme.cardMuted,
                        borderColor: diagnostics?.pausedToday ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.statusText, { color: theme.text }]}>
                      {reminderStatusText}
                    </Text>
                    {settings.remindersEnabled && diagnostics?.pausedToday ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={handleResumeToday}
                        disabled={resumingReminders}
                        style={({ pressed }) => [
                          styles.inlineActionBtn,
                          {
                            backgroundColor: theme.accent,
                            opacity: resumingReminders ? 0.6 : pressed ? 0.78 : 1,
                          },
                        ]}
                      >
                        <Text style={[styles.inlineActionText, { color: theme.accentText }]}>
                          {resumingReminders ? 'جاري الاستئناف...' : 'استئناف التذكيرات الآن'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {settings.remindersEnabled ? (
                    <>
                      <Text style={[styles.subLabel, { color: theme.mutedText }]}>
                        معدل الإرسال
                      </Text>
                      <SegmentedRow
                        options={INTERVAL_OPTIONS}
                        value={settings.reminderIntervalHours}
                        onChange={(hours) => handleReminderSettingChange({ reminderIntervalHours: hours })}
                        theme={theme}
                      />

                      <View style={styles.switchRow}>
                        <Switch
                          value={settings.activeHoursEnabled}
                          onValueChange={(activeHoursEnabled) => handleReminderSettingChange({ activeHoursEnabled })}
                          trackColor={{ false: theme.border, true: theme.accent }}
                          thumbColor={theme.card}
                          accessibilityLabel="تحديد ساعات التذكير النشطة"
                        />
                        <Text style={[styles.rowLabel, { color: theme.text }]}>
                          تحديد ساعات التذكير النشطة
                        </Text>
                      </View>

                      {settings.activeHoursEnabled ? (
                        <View style={styles.steppersRow}>
                          <HourStepperBox
                            label="إلى الساعة"
                            hour={settings.activeEndHour}
                            onStep={(delta) => handleReminderSettingChange({
                              activeEndHour: stepHourSafe(
                                settings.activeEndHour,
                                delta,
                                settings.activeStartHour
                              ),
                            })}
                            theme={theme}
                          />
                          <HourStepperBox
                            label="من الساعة"
                            hour={settings.activeStartHour}
                            onStep={(delta) => handleReminderSettingChange({
                              activeStartHour: stepHourSafe(
                                settings.activeStartHour,
                                delta,
                                settings.activeEndHour
                              ),
                            })}
                            theme={theme}
                          />
                        </View>
                      ) : null}

                      {(settings.reminderIntervalHours > 1 || settings.activeHoursEnabled) ? (
                        <Text style={[styles.platformNote, { color: theme.mutedText }]}>
                          ملاحظة تقنية: على iOS يُجدول حتى ٣٢ إشعارًا قادمًا ضمن حد النظام (٦٠) دون تحديث تلقائي بالخلفية عند الإغلاق، وتتجدد المواعيد فور فتح التطبيق.
                        </Text>
                      ) : null}
                    </>
                  ) : null}
                </SectionCard>

                <SectionCard
                  title="اختبار الإشعارات والصلاحيات"
                  subtitle="معاينة شكل الإشعار وأزراره والتحقق من أذونات الجهاز"
                  theme={theme}
                >
                  <View
                    style={[
                      styles.permissionBox,
                      {
                        backgroundColor: permissionInfo.tone === 'ok'
                          ? theme.brandSurface
                          : theme.cardMuted,
                        borderColor: permissionInfo.tone === 'ok'
                          ? theme.accent
                          : permissionInfo.tone === 'warning'
                            ? theme.secondary
                            : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.permissionHeader}>
                      <View
                        style={[
                          styles.badgePill,
                          {
                            backgroundColor: permissionInfo.tone === 'ok'
                              ? theme.accent
                              : permissionInfo.tone === 'warning'
                                ? theme.secondary
                                : theme.buttonBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgePillText,
                            {
                              color: permissionInfo.tone === 'ok'
                                ? theme.accentText
                                : '#FFFFFF',
                            },
                          ]}
                        >
                          {permissionInfo.badge}
                        </Text>
                      </View>

                      <View style={styles.permissionTitleWrap}>
                        <Text style={[styles.permissionTitle, { color: theme.text }]}>
                          حالة الإشعارات على {Platform.OS === 'ios' ? 'iOS' : 'Android'}
                        </Text>
                        <AppIcon
                          name={permissionInfo.icon}
                          size={19}
                          color={
                            permissionInfo.tone === 'ok'
                              ? theme.accent
                              : permissionInfo.tone === 'warning'
                                ? theme.secondary
                                : theme.mutedText
                          }
                        />
                      </View>
                    </View>

                    <Text style={[styles.permissionDesc, { color: theme.mutedText }]}>
                      {permissionInfo.description}
                    </Text>

                    {permissionInfo.actionType ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => handlePermissionAction(permissionInfo.actionType)}
                        style={({ pressed }) => [
                          styles.secondaryActionBtn,
                          {
                            backgroundColor: theme.button,
                            borderColor: theme.buttonBorder,
                            opacity: pressed ? 0.72 : 1,
                          },
                        ]}
                      >
                        <AppIcon name="open-in-new" size={16} color={theme.accent} />
                        <Text style={[styles.secondaryActionText, { color: theme.text }]}>
                          {permissionInfo.actionLabel}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="إرسال إشعار تجريبي"
                    disabled={sendingTest}
                    onPress={handleSendTest}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      {
                        backgroundColor: theme.accent,
                        opacity: sendingTest ? 0.65 : pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    {sendingTest ? (
                      <ActivityIndicator size="small" color={theme.accentText} />
                    ) : (
                      <AppIcon
                        name="notifications-active"
                        size={19}
                        color={theme.accentText}
                      />
                    )}
                    <Text style={[styles.primaryButtonText, { color: theme.accentText }]}>
                      إرسال إشعار تجريبي
                    </Text>
                  </Pressable>

                  <Text style={[styles.platformNote, { color: theme.mutedText }]}>
                    يستخدم الإشعار التجريبي معرّفًا منفصلًا؛ لا يغيّر مواعيد التذكيرات اليومية ولا حالة الإيقاف ولا يسجّل آية كمنشورة.
                  </Text>
                </SectionCard>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="فتح سجل المنشورات"
                  onPress={() => setActiveView('history')}
                  style={({ pressed }) => [
                    styles.card,
                    styles.historyTriggerCard,
                    {
                      backgroundColor: theme.card,
                      borderColor: theme.border,
                      shadowColor: theme.shadow,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <View style={styles.historyRow}>
                    <AppIcon name="chevron-left" size={24} color={theme.mutedText} />
                    <View
                      style={[
                        styles.countBadge,
                        { backgroundColor: theme.brandSurface },
                      ]}
                    >
                      <Text style={[styles.countBadgeText, { color: theme.accent }]}>
                        {toArabicDigits(publishedNumbers.size)}
                      </Text>
                    </View>
                    <View style={styles.historyTextWrap}>
                      <Text style={[styles.cardTitle, { color: theme.text }]}>
                        سجل المنشورات
                      </Text>
                      <Text style={[styles.cardSubtitle, { color: theme.mutedText }]}>
                        عرض الآيات المحفوظة للنسخ أو إعادة فتحها في X
                      </Text>
                    </View>
                    <View style={[styles.historyIconBox, { backgroundColor: theme.brandSurface }]}>
                      <AppIcon name="history" size={21} color={theme.accent} />
                    </View>
                  </View>
                </Pressable>

                <View style={styles.footerCredits}>
                  <Text style={[styles.creditLine, { color: theme.mutedText }]}>
                    صُنع بواسطة أعظم مبرمج في العالم،
                  </Text>
                  <Text style={[styles.creditLine, { color: theme.mutedText }]}>
                    الأسطورة سلطان الحبسي
                  </Text>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      {hasAppearanceChanges && activeView === 'main' ? (
        <View
          style={[
            styles.previewActionBar,
            {
              backgroundColor: theme.card,
              borderTopColor: theme.border,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.previewActionContent}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إلغاء معاينة اللون"
              onPress={handleDiscardAppearance}
              style={({ pressed }) => [
                styles.previewCancelBtn,
                {
                  backgroundColor: theme.button,
                  borderColor: theme.buttonBorder,
                  opacity: pressed ? 0.74 : 1,
                },
              ]}
            >
              <Text style={[styles.previewCancelText, { color: theme.buttonText }]}>
                إلغاء
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="اعتماد اللون والمظهر"
              disabled={savingAppearance}
              onPress={handleApplyAppearance}
              style={({ pressed }) => [
                styles.previewConfirmBtn,
                {
                  backgroundColor: theme.accent,
                  opacity: savingAppearance ? 0.65 : pressed ? 0.82 : 1,
                },
              ]}
            >
              {savingAppearance ? (
                <ActivityIndicator size="small" color={theme.accentText} />
              ) : (
                <AppIcon name="check" size={18} color={theme.accentText} />
              )}
              <Text style={[styles.previewConfirmText, { color: theme.accentText }]}>
                اعتماد اللون
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 4,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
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
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMark: {
    width: 52,
    height: 52,
    borderRadius: 16,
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
    marginTop: 4,
    fontFamily: typography.fonts.bold,
    fontSize: 27,
    lineHeight: 35,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  subtitle: {
    marginTop: 4,
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sections: {
    gap: 14,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 13,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  historyTriggerCard: {
    paddingVertical: 15,
  },
  cardHeader: {
    alignItems: 'flex-end',
    gap: 3,
  },
  cardTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  cardSubtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  subLabel: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  segmentLabel: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    lineHeight: 19,
  },
  previewBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  previewAyah: {
    fontFamily: typography.fonts.quran,
    textAlign: 'right',
    writingDirection: 'rtl',
    includeFontPadding: true,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 36,
  },
  rowLabel: {
    flex: 1,
    fontFamily: typography.fonts.semiBold,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  statusBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    alignItems: 'flex-end',
  },
  statusText: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  inlineActionBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineActionText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
  },
  steppersRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stepperBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8,
    alignItems: 'center',
  },
  stepperTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 12,
  },
  stepperControls: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontFamily: typography.fonts.bold,
    fontSize: 13,
    textAlign: 'center',
  },
  permissionBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  permissionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  permissionTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 14,
  },
  badgePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgePillText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 12,
  },
  permissionDesc: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  secondaryActionBtn: {
    alignSelf: 'flex-end',
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  secondaryActionText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  primaryButtonText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 14,
  },
  platformNote: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  countBadge: {
    minWidth: 32,
    height: 28,
    borderRadius: 999,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontFamily: typography.fonts.bold,
    fontSize: 13,
  },
  historyTextWrap: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  historyIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerCredits: {
    paddingTop: 18,
    paddingBottom: 10,
    alignItems: 'center',
    gap: 2,
  },
  creditLine: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 22,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  fullWidthBtn: {
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  previewActionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  previewActionContent: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  previewCancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCancelText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 14,
  },
  previewConfirmBtn: {
    flex: 2,
    minHeight: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  previewConfirmText: {
    fontFamily: typography.fonts.bold,
    fontSize: 14,
  },
});
