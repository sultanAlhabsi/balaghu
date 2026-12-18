import { useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AppIcon from './AppIcon';
import {
  DEFAULT_CUSTOM_ACCENT,
  DEFAULT_THEME_PRESET,
  THEME_PRESETS,
  getContrastRatio,
  hexToRgb,
  hslToHex,
  normalizeHexColor,
  rgbToHsl,
} from '../theme/colors';
import { typography } from '../theme/typography';

const HUE_STOPS = Array.from({ length: 36 }, (_, index) => index * 10);
const DEPTH_STOPS = [
  { s: 35, l: 44 },
  { s: 48, l: 42 },
  { s: 60, l: 40 },
  { s: 72, l: 38 },
  { s: 78, l: 34 },
  { s: 78, l: 30 },
  { s: 72, l: 26 },
  { s: 62, l: 22 },
];

function HorizontalSpectrumSlider({
  stops,
  renderColor,
  valueRatio,
  onChangeRatio,
  thumbColor,
  borderColor,
  accessibilityLabel,
}) {
  const trackWidthRef = useRef(1);
  const [trackWidth, setTrackWidth] = useState(0);

  const emitRatio = (locationX) => {
    const width = trackWidthRef.current;
    if (width <= 0) return;
    const clamped = Math.max(0, Math.min(1, locationX / width));
    onChangeRatio(clamped);
  };

  const panResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => (
        Math.abs(gesture.dx) >= Math.abs(gesture.dy)
      ),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        emitRatio(event.nativeEvent.locationX);
      },
      onPanResponderMove: (event) => {
        emitRatio(event.nativeEvent.locationX);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onChangeRatio]
  );

  const clampedRatio = Math.max(0, Math.min(1, valueRatio));
  const thumbSize = 24;
  const thumbLeft = trackWidth > thumbSize
    ? clampedRatio * (trackWidth - thumbSize)
    : 0;

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => {
        const nextWidth = event.nativeEvent.layout.width;
        trackWidthRef.current = nextWidth;
        setTrackWidth(nextWidth);
      }}
      {...panResponder.panHandlers}
      style={[styles.sliderTrackWrap, { borderColor }]}
    >
      <View pointerEvents="none" style={styles.sliderSegments}>
        {stops.map((stop, index) => (
          <View
            key={index}
            style={[styles.sliderSegment, { backgroundColor: renderColor(stop) }]}
          />
        ))}
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.sliderThumb,
          {
            left: thumbLeft,
            backgroundColor: thumbColor,
            borderColor: '#FFFFFF',
          },
        ]}
      />
    </View>
  );
}

export default function ColorCustomizer({
  theme,
  resolvedScheme,
  themePreset,
  customAccentColor,
  onSelectPreset,
  onChangeCustomColor,
  onResetDefault,
}) {
  const normalizedHex = normalizeHexColor(customAccentColor) || DEFAULT_CUSTOM_ACCENT;
  const currentRgb = hexToRgb(normalizedHex) || { r: 31, g: 122, b: 92 };
  const currentHsl = rgbToHsl(currentRgb);
  const [hue, setHue] = useState(() => currentHsl.h);
  const [depthRatio, setDepthRatio] = useState(() => {
    const clampedL = Math.max(22, Math.min(46, currentHsl.l));
    return (46 - clampedL) / 24;
  });

  const isCustomSelected = themePreset === 'custom';
  const isDefaultPine = themePreset === DEFAULT_THEME_PRESET;

  const updateFromHueAndDepth = (nextHue, nextDepthRatio) => {
    const sat = Math.round(42 + nextDepthRatio * 34);
    const light = Math.round(46 - nextDepthRatio * 24);
    const nextHex = hslToHex(nextHue, sat, light);
    onChangeCustomColor(nextHex);
  };

  const contrastRatio = getContrastRatio(theme.accent, theme.card);
  const contrastLabel = contrastRatio >= 4.5 ? 'تباين واضح ومريح' : 'تباين متوسط';

  return (
    <View style={styles.container}>
      <View style={styles.sectionLabelRow}>
        {!isDefaultPine ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="استعادة اللون الافتراضي"
            onPress={() => {
              setHue(160);
              setDepthRatio(0.45);
              onResetDefault();
            }}
            style={({ pressed }) => [
              styles.resetChip,
              {
                backgroundColor: theme.button,
                borderColor: theme.buttonBorder,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <AppIcon name="restart-alt" size={14} color={theme.accent} />
            <Text style={[styles.resetChipText, { color: theme.accent }]}>
              الافتراضي
            </Text>
          </Pressable>
        ) : <View />}
        <Text style={[styles.subLabel, { color: theme.mutedText }]}>
          ثيمات جاهزة ولون التطبيق
        </Text>
      </View>

      <View style={styles.presetsGrid}>
        {THEME_PRESETS.map((preset) => {
          const selected = themePreset === preset.id;
          const swatchColor = resolvedScheme === 'dark' ? preset.darkAccent : preset.lightAccent;
          return (
            <Pressable
              key={preset.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`ثيم ${preset.label}`}
              onPress={() => onSelectPreset(preset.id)}
              style={({ pressed }) => [
                styles.presetTile,
                {
                  backgroundColor: selected ? theme.brandSurface : theme.button,
                  borderColor: selected ? theme.accent : theme.buttonBorder,
                  opacity: pressed ? 0.74 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.swatchCircle,
                  { backgroundColor: swatchColor },
                ]}
              >
                {selected ? (
                  <AppIcon
                    name="check"
                    size={13}
                    color={resolvedScheme === 'dark' ? '#06130E' : '#FFFFFF'}
                  />
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.presetLabel,
                  { color: selected ? theme.accent : theme.buttonText },
                ]}
              >
                {preset.label}
              </Text>
            </Pressable>
          );
        })}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: isCustomSelected }}
          accessibilityLabel="اختيار لون مخصص"
          onPress={() => {
            if (!isCustomSelected) {
              const seedHex = normalizedHex || hslToHex(hue, 60, 36);
              onChangeCustomColor(seedHex);
            }
          }}
          style={({ pressed }) => [
            styles.presetTile,
            styles.customTile,
            {
              backgroundColor: isCustomSelected ? theme.brandSurface : theme.button,
              borderColor: isCustomSelected ? theme.accent : theme.buttonBorder,
              opacity: pressed ? 0.74 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.swatchCircle,
              {
                backgroundColor: isCustomSelected ? theme.accent : theme.cardMuted,
                borderWidth: isCustomSelected ? 0 : 1,
                borderColor: theme.border,
              },
            ]}
          >
            <AppIcon
              name="colorize"
              size={13}
              color={isCustomSelected ? theme.accentText : theme.accent}
            />
          </View>
          <Text
            numberOfLines={1}
            style={[
              styles.presetLabel,
              { color: isCustomSelected ? theme.accent : theme.buttonText },
            ]}
          >
            لون مخصص
          </Text>
        </Pressable>
      </View>

      {isCustomSelected ? (
        <View
          style={[
            styles.customPickerCard,
            {
              backgroundColor: theme.cardMuted,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.pickerHeader}>
            <View
              style={[
                styles.hexBadge,
                { backgroundColor: theme.brandSurface, borderColor: theme.accent },
              ]}
            >
              <View style={[styles.hexDot, { backgroundColor: theme.accent }]} />
              <Text style={[styles.hexText, { color: theme.accent }]}>
                {theme.accent}
              </Text>
            </View>
            <Text style={[styles.pickerTitle, { color: theme.text }]}>
              درجة اللون الأساسية
            </Text>
          </View>

          <HorizontalSpectrumSlider
            stops={HUE_STOPS}
            renderColor={(stopHue) => hslToHex(stopHue, 68, 42)}
            valueRatio={hue / 360}
            thumbColor={hslToHex(hue, 70, 42)}
            borderColor={theme.border}
            accessibilityLabel="شريط اختيار درجة اللون"
            onChangeRatio={(ratio) => {
              const nextHue = Math.round(ratio * 359);
              setHue(nextHue);
              updateFromHueAndDepth(nextHue, depthRatio);
            }}
          />

          <Text style={[styles.sliderCaption, { color: theme.mutedText }]}>
            عمق اللون وتشبّعه
          </Text>
          <HorizontalSpectrumSlider
            stops={DEPTH_STOPS}
            renderColor={(stop) => hslToHex(hue, stop.s, stop.l)}
            valueRatio={depthRatio}
            thumbColor={theme.accent}
            borderColor={theme.border}
            accessibilityLabel="شريط اختيار عمق اللون"
            onChangeRatio={(ratio) => {
              setDepthRatio(ratio);
              updateFromHueAndDepth(hue, ratio);
            }}
          />

          <View style={styles.contrastRow}>
            <Text style={[styles.contrastHint, { color: theme.mutedText }]}>
              تُضبط درجات الوضعين الفاتح والداكن تلقائيًا ({contrastLabel})
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    marginTop: 4,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subLabel: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  resetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  resetChipText: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 12,
  },
  presetsGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetTile: {
    width: '31.5%',
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 8,
  },
  customTile: {
    width: '100%',
  },
  swatchCircle: {
    width: 22,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetLabel: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    lineHeight: 19,
  },
  customPickerCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pickerTitle: {
    fontFamily: typography.fonts.semiBold,
    fontSize: 13,
    textAlign: 'right',
  },
  hexBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  hexDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  hexText: {
    fontFamily: typography.fonts.bold,
    fontSize: 12,
  },
  sliderCaption: {
    fontFamily: typography.fonts.regular,
    fontSize: 12,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sliderTrackWrap: {
    height: 30,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  sliderSegments: {
    flex: 1,
    flexDirection: 'row',
  },
  sliderSegment: {
    flex: 1,
    height: '100%',
  },
  sliderThumb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 2.5,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  contrastRow: {
    alignItems: 'flex-end',
  },
  contrastHint: {
    fontFamily: typography.fonts.regular,
    fontSize: 11.5,
    lineHeight: 18,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
