export const DEFAULT_THEME_PRESET = 'pine';
export const DEFAULT_CUSTOM_ACCENT = '#1F7A5C';

const BASE_LIGHT = Object.freeze({
  background: '#FAFAF7',
  card: '#FFFFFF',
  text: '#151B18',
  mutedText: '#69746E',
  secondary: '#B88A32',
  shadow: '#23352D',
  snackbar: '#151B18',
  snackbarText: '#FFFFFF',
});

const BASE_DARK = Object.freeze({
  background: '#0B0F0D',
  card: '#141A17',
  cardMuted: '#19211D',
  border: '#26302C',
  subtleBorder: '#202823',
  text: '#F1F5EF',
  mutedText: '#AEB8B2',
  secondary: '#E0B45B',
  button: '#1A231F',
  buttonText: '#F1F5EF',
  buttonBorder: '#27332E',
  shadow: '#000000',
  snackbar: '#F1F5EF',
  snackbarText: '#0B0F0D',
});

const DEFAULT_PINE_THEMES = Object.freeze({
  light: {
    ...BASE_LIGHT,
    cardMuted: '#F0F6F2',
    brandSurface: '#DDF4EA',
    border: '#E4EAE5',
    subtleBorder: '#EEF2EE',
    accent: '#1F7A5C',
    accentText: '#FFFFFF',
    button: '#F5F8F6',
    buttonText: '#151B18',
    buttonBorder: '#E5ECE7',
  },
  dark: {
    ...BASE_DARK,
    brandSurface: '#13251E',
    accent: '#73D7B3',
    accentText: '#06130E',
  },
});

export const THEME_PRESETS = Object.freeze([
  {
    id: 'pine',
    label: 'الصنوبر',
    lightAccent: '#1F7A5C',
    darkAccent: '#73D7B3',
  },
  {
    id: 'indigo',
    label: 'النيلي',
    lightAccent: '#2B5B84',
    darkAccent: '#7DB4E8',
  },
  {
    id: 'amber',
    label: 'الكهرماني',
    lightAccent: '#94620E',
    darkAccent: '#E5B75D',
  },
  {
    id: 'burgundy',
    label: 'العنابي',
    lightAccent: '#8B3A4C',
    darkAccent: '#E58E9F',
  },
  {
    id: 'plum',
    label: 'البنفسجي',
    lightAccent: '#6A4C93',
    darkAccent: '#B99EE3',
  },
  {
    id: 'slate',
    label: 'الحجري',
    lightAccent: '#475569',
    darkAccent: '#94A3B8',
  },
]);

export const THEME_PRESET_IDS = Object.freeze(THEME_PRESETS.map((preset) => preset.id));

export function normalizeHexColor(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const shortMatch = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const fullMatch = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (fullMatch) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  return null;
}

export function hexToRgb(hex) {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }) {
  const clamp = (channel) => Math.max(0, Math.min(255, Math.round(channel)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export function rgbToHsl({ r, g, b }) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hue < 60) {
    [r1, g1, b1] = [c, x, 0];
  } else if (hue < 120) {
    [r1, g1, b1] = [x, c, 0];
  } else if (hue < 180) {
    [r1, g1, b1] = [0, c, x];
  } else if (hue < 240) {
    [r1, g1, b1] = [0, x, c];
  } else if (hue < 300) {
    [r1, g1, b1] = [x, 0, c];
  } else {
    [r1, g1, b1] = [c, 0, x];
  }

  return rgbToHex({
    r: (r1 + m) * 255,
    g: (g1 + m) * 255,
    b: (b1 + m) * 255,
  });
}

function blendHex(baseHex, tintHex, ratio) {
  const base = hexToRgb(baseHex);
  const tint = hexToRgb(tintHex);
  if (!base || !tint) return baseHex;
  const weight = Math.max(0, Math.min(1, ratio));
  return rgbToHex({
    r: base.r + (tint.r - base.r) * weight,
    g: base.g + (tint.g - base.g) * weight,
    b: base.b + (tint.b - base.b) * weight,
  });
}

function channelToLinear(channel) {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function getRelativeLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return (
    0.2126 * channelToLinear(rgb.r)
    + 0.7152 * channelToLinear(rgb.g)
    + 0.0722 * channelToLinear(rgb.b)
  );
}

export function getContrastRatio(hexA, hexB) {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function ensureAccessibleAccent(hex, scheme) {
  const normalized = normalizeHexColor(hex) || DEFAULT_CUSTOM_ACCENT;
  const { h, s, l } = rgbToHsl(hexToRgb(normalized));
  const surface = scheme === 'dark' ? BASE_DARK.card : BASE_LIGHT.background;

  if (scheme === 'dark') {
    const safeSat = s < 12 ? s : Math.max(35, Math.min(82, s));
    let nextL = Math.max(58, Math.min(78, l));
    let candidate = hslToHex(h, safeSat, nextL);
    while (getContrastRatio(candidate, surface) < 4.5 && nextL < 92) {
      nextL += 2;
      candidate = hslToHex(h, safeSat, nextL);
    }
    return candidate;
  }

  let nextL = Math.min(46, Math.max(20, l));
  let candidate = hslToHex(h, s, nextL);
  while (getContrastRatio(candidate, surface) < 4.5 && nextL > 12) {
    nextL -= 2;
    candidate = hslToHex(h, s, nextL);
  }
  return candidate;
}

function pickBestForeground(backgroundHex, lightCandidate, darkCandidate) {
  const lightContrast = getContrastRatio(backgroundHex, lightCandidate);
  const darkContrast = getContrastRatio(backgroundHex, darkCandidate);
  return lightContrast >= darkContrast ? lightCandidate : darkCandidate;
}

export function findPreset(presetId) {
  return THEME_PRESETS.find((item) => item.id === presetId) || null;
}

export function buildThemeFromAccent(accentHex, scheme = 'light') {
  const isDark = scheme === 'dark';
  const accent = ensureAccessibleAccent(accentHex, isDark ? 'dark' : 'light');

  if (isDark) {
    return {
      ...BASE_DARK,
      brandSurface: blendHex(BASE_DARK.background, accent, 0.16),
      accent,
      accentText: pickBestForeground(accent, '#FFFFFF', '#06130E'),
    };
  }

  return {
    ...BASE_LIGHT,
    cardMuted: blendHex('#FFFFFF', accent, 0.06),
    brandSurface: blendHex('#FFFFFF', accent, 0.14),
    border: blendHex('#FFFFFF', accent, 0.15),
    subtleBorder: blendHex('#FFFFFF', accent, 0.08),
    accent,
    accentText: pickBestForeground(accent, '#FFFFFF', '#151B18'),
    button: blendHex('#FFFFFF', accent, 0.04),
    buttonText: BASE_LIGHT.text,
    buttonBorder: blendHex('#FFFFFF', accent, 0.14),
  };
}

export function getTheme(scheme, options = {}) {
  const resolvedScheme = scheme === 'dark' ? 'dark' : 'light';
  const presetId = options?.themePreset || DEFAULT_THEME_PRESET;

  if (presetId === 'pine') {
    return DEFAULT_PINE_THEMES[resolvedScheme];
  }

  if (presetId === 'custom') {
    const customHex = normalizeHexColor(options?.customAccentColor) || DEFAULT_CUSTOM_ACCENT;
    return buildThemeFromAccent(customHex, resolvedScheme);
  }

  const preset = findPreset(presetId);
  if (!preset) {
    return DEFAULT_PINE_THEMES[resolvedScheme];
  }

  const presetAccent = resolvedScheme === 'dark' ? preset.darkAccent : preset.lightAccent;
  if (resolvedScheme === 'dark') {
    return {
      ...BASE_DARK,
      brandSurface: blendHex(BASE_DARK.background, presetAccent, 0.16),
      accent: presetAccent,
      accentText: pickBestForeground(presetAccent, '#FFFFFF', '#06130E'),
    };
  }

  return {
    ...BASE_LIGHT,
    cardMuted: blendHex('#FFFFFF', presetAccent, 0.06),
    brandSurface: blendHex('#FFFFFF', presetAccent, 0.14),
    border: blendHex('#FFFFFF', presetAccent, 0.15),
    subtleBorder: blendHex('#FFFFFF', presetAccent, 0.08),
    accent: presetAccent,
    accentText: pickBestForeground(presetAccent, '#FFFFFF', '#151B18'),
    button: blendHex('#FFFFFF', presetAccent, 0.04),
    buttonText: BASE_LIGHT.text,
    buttonBorder: blendHex('#FFFFFF', presetAccent, 0.14),
  };
}
