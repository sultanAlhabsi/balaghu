import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import AppIcon from './AppIcon';
import ActionButton from './ActionButton';
import { globalNumberToVerseKey } from '../services/quranApi';
import { typography } from '../theme/typography';
import { formatPublishedDateLabel, toArabicDigits } from '../utils/arabicFormat';

export default function PublishedHistoryView({
  theme,
  ayahFontSize = 'medium',
  publishedNumbers,
  historyStore,
  lookupAyah,
  openCompose,
  onCopied,
  onError,
}) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hydrating, setHydrating] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const ayahMetrics = typography.ayahSizes[ayahFontSize] || typography.ayahSizes.medium;

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const savedEntries = await historyStore.load();
      const savedMap = new Map(savedEntries.map((item) => [item.globalNumber, item]));
      const orderedNumbers = [...publishedNumbers];
      const missingNumbers = orderedNumbers
        .filter((num) => !savedMap.has(num))
        .reverse();

      const merged = [
        ...savedEntries,
        ...missingNumbers.map((num) => ({
          globalNumber: num,
          placeholder: true,
        })),
      ];
      setEntries(merged);
      setLoading(false);

      if (missingNumbers.length > 0 && typeof lookupAyah === 'function') {
        setHydrating(true);
        const settled = await Promise.allSettled(
          missingNumbers.slice(0, 20).map((num) => lookupAyah(num))
        );
        const resolved = settled
          .filter((res) => res.status === 'fulfilled' && res.value)
          .map((res) => ({ ...res.value, publishedAt: null }));

        if (resolved.length > 0) {
          await historyStore.mergeMissing(resolved).catch(() => undefined);
          const resolvedMap = new Map(resolved.map((item) => [item.globalNumber, item]));
          setEntries((current) => current.map((item) => (
            item.placeholder && resolvedMap.has(item.globalNumber)
              ? resolvedMap.get(item.globalNumber)
              : item
          )));
        }
        setHydrating(false);
      }
    } catch {
      setLoading(false);
      setHydrating(false);
      onError?.('تعذر تحميل سجل المنشورات');
    }
  }, [historyStore, lookupAyah, onError, publishedNumbers]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (copiedId === null) return undefined;
    const timer = setTimeout(() => setCopiedId(null), 1300);
    return () => clearTimeout(timer);
  }, [copiedId]);

  const copyEntry = async (entry) => {
    try {
      await Clipboard.setStringAsync(entry.tweetText);
      setCopiedId(entry.globalNumber);
      onCopied?.('تم نسخ الآية');
    } catch {
      onError?.('تعذر نسخ الآية');
    }
  };

  const reopenInX = async (entry) => {
    try {
      await openCompose(entry.tweetText);
    } catch {
      onError?.('تعذر فتح منصة X');
    }
  };

  if (loading) {
    return (
      <View style={styles.emptyContainer}>
        <ActivityIndicator size="large" color={theme.accent} />
        <Text style={[styles.emptyTitle, { color: theme.mutedText }]}>
          جاري تحميل سجل المنشورات
        </Text>
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <View style={[styles.emptyIconBox, { backgroundColor: theme.brandSurface }]}>
          <AppIcon name="history" size={30} color={theme.accent} />
        </View>
        <Text style={[styles.emptyTitle, { color: theme.text }]}>
          لا توجد آيات منشورة بعد
        </Text>
        <Text style={[styles.emptySubtitle, { color: theme.mutedText }]}>
          عند الضغط على زر «نشر» من أي بطاقة أو إشعار، ستُحفظ الآية هنا للمراجعة أو النسخ أو إعادة النشر.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      <Text style={[styles.note, { color: theme.mutedText }]}>
        يعرض السجل الآيات التي فتحت شاشة النشر في X لها من داخل التطبيق أو الإشعارات.
      </Text>

      {hydrating ? (
        <View style={styles.hydratingRow}>
          <ActivityIndicator size="small" color={theme.accent} />
          <Text style={[styles.hydratingText, { color: theme.mutedText }]}>
            جاري استكمال نصوص الآيات السابقة...
          </Text>
        </View>
      ) : null}

      {entries.map((entry) => {
        if (entry.placeholder) {
          let fallbackLabel = `آية رقم ${toArabicDigits(entry.globalNumber)}`;
          try {
            const key = globalNumberToVerseKey(entry.globalNumber);
            fallbackLabel = `سورة رقم ${toArabicDigits(key.surahNumber)} • آية ${toArabicDigits(key.ayahNumber)}`;
          } catch {
            // Keep globalNumber fallback label.
          }

          return (
            <View
              key={`placeholder-${entry.globalNumber}`}
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.surah, { color: theme.text }]}>{fallbackLabel}</Text>
                <Text style={[styles.metaMuted, { color: theme.mutedText }]}>منشور سابق</Text>
              </View>
              <Text style={[styles.placeholderNote, { color: theme.mutedText }]}>
                تعذر جلب نص الآية الآن. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={loadHistory}
                style={({ pressed }) => [
                  styles.retryPill,
                  {
                    backgroundColor: theme.button,
                    borderColor: theme.buttonBorder,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Text style={[styles.retryText, { color: theme.buttonText }]}>تحديث النص</Text>
              </Pressable>
            </View>
          );
        }

        const dateLabel = formatPublishedDateLabel(entry.publishedAt);

        return (
          <View
            key={entry.globalNumber}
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
              <Text style={[styles.metaMuted, { color: theme.mutedText }]}>
                {dateLabel || 'منشور سابق'}
              </Text>
              <View style={styles.metaRight}>
                <Text style={[styles.surah, { color: theme.text }]}>سورة {entry.surah}</Text>
                <Text style={[styles.reference, { color: theme.mutedText }]}>{entry.reference}</Text>
              </View>
            </View>

            <Text
              style={[
                styles.ayahText,
                {
                  color: theme.text,
                  fontSize: ayahMetrics.fontSize,
                  lineHeight: ayahMetrics.lineHeight,
                },
              ]}
            >
              ﴿ {entry.text} ۝{entry.number}﴾
            </Text>

            <View style={styles.actions}>
              <ActionButton
                icon="x"
                label="إعادة نشر"
                variant="primary"
                theme={theme}
                onPress={() => reopenInX(entry)}
                accessibilityLabel={`إعادة فتح ${entry.reference} للنشر في X`}
              />
              <ActionButton
                icon="content-copy"
                label="نسخ"
                theme={theme}
                success={copiedId === entry.globalNumber}
                onPress={() => copyEntry(entry)}
                accessibilityLabel={`نسخ ${entry.reference}`}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  note: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginBottom: 2,
  },
  hydratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  hydratingText: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    textAlign: 'right',
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 14,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaRight: {
    alignItems: 'flex-end',
  },
  surah: {
    fontFamily: typography.fonts.bold,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'right',
  },
  reference: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'right',
  },
  metaMuted: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'left',
  },
  ayahText: {
    fontFamily: typography.fonts.quran,
    paddingTop: 4,
    paddingBottom: 6,
    textAlign: 'right',
    writingDirection: 'rtl',
    includeFontPadding: true,
  },
  actions: {
    flexDirection: 'row',
    gap: 9,
  },
  placeholderNote: {
    fontFamily: typography.fonts.regular,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  retryPill: {
    alignSelf: 'flex-end',
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
  },
  emptyContainer: {
    minHeight: 320,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyIconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
});
