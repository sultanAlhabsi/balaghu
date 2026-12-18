import assert from 'node:assert/strict';
import test from 'node:test';
import {
  THEME_PRESETS,
  buildThemeFromAccent,
  getContrastRatio,
  getTheme,
  normalizeHexColor,
} from '../src/mobile/theme/colors.js';

test('preserves default pine light and dark theme tokens', () => {
  const light = getTheme('light');
  const dark = getTheme('dark');

  assert.equal(light.background, '#FAFAF7');
  assert.equal(light.accent, '#1F7A5C');
  assert.equal(light.accentText, '#FFFFFF');
  assert.equal(dark.background, '#0B0F0D');
  assert.equal(dark.accent, '#73D7B3');
  assert.equal(dark.accentText, '#06130E');
});

test('all curated presets maintain accessible >= 4.5:1 contrast in light and dark modes', () => {
  for (const preset of THEME_PRESETS) {
    const light = getTheme('light', { themePreset: preset.id });
    const dark = getTheme('dark', { themePreset: preset.id });

    assert.ok(getContrastRatio(light.accent, light.background) >= 4.5, `${preset.id} light bg`);
    assert.ok(getContrastRatio(light.accent, light.accentText) >= 4.5, `${preset.id} light btn`);
    assert.ok(getContrastRatio(dark.accent, dark.card) >= 4.5, `${preset.id} dark card`);
    assert.ok(getContrastRatio(dark.accent, dark.accentText) >= 4.5, `${preset.id} dark btn`);
  }
});

test('custom color engine adjusts extreme colors to stay readable in both light and dark modes', () => {
  const brightYellowLight = buildThemeFromAccent('#FFFF00', 'light');
  const darkNavyDark = buildThemeFromAccent('#050A24', 'dark');

  assert.ok(getContrastRatio(brightYellowLight.accent, brightYellowLight.background) >= 4.5);
  assert.ok(getContrastRatio(brightYellowLight.accent, brightYellowLight.accentText) >= 4.5);
  assert.ok(getContrastRatio(darkNavyDark.accent, darkNavyDark.card) >= 4.5);
  assert.ok(getContrastRatio(darkNavyDark.accent, darkNavyDark.accentText) >= 4.5);

  assert.equal(normalizeHexColor(' #3a9 '), '#33AA99');
  assert.equal(normalizeHexColor('invalid'), null);
});
