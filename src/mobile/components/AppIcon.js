import { Text } from 'react-native';

export const ICON_GLYPHS = Object.freeze({
  settings: '\ue8b8',
  'auto-stories': '\ue666',
  'cloud-off': '\ue2c1',
  remove: '\ue15b',
  add: '\ue145',
  'dark-mode': '\ue51c',
  'light-mode': '\ue518',
  'brightness-auto': '\ue1ab',
  'notifications-none': '\ue7f5',
  'notifications-off': '\ue7f6',
  'notifications-paused': '\ue7f8',
  schedule: '\ue8b5',
  'notifications-active': '\ue7f7',
  'open-in-new': '\ue89e',
  'chevron-left': '\ue5cb',
  history: '\ue889',
  'arrow-forward': '\ue5c8',
  close: '\ue5cd',
  tune: '\ue429',
  'ios-share': '\ue6b8',
  'content-copy': '\ue14d',
  check: '\ue5ca',
  palette: '\ue40a',
  colorize: '\ue3b8',
  refresh: '\ue5d5',
  widgets: '\ue1bd',
  'restart-alt': '\uf053',
  'x-twitter': '\uf800',
});

export default function AppIcon({ name, size = 20, color, style }) {
  const glyph = ICON_GLYPHS[name] ?? '';

  return (
    <Text
      allowFontScaling={false}
      accessible={false}
      style={[
        {
          fontFamily: 'BalaghuIcons',
          fontSize: size,
          lineHeight: size,
          color,
          textAlign: 'center',
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {glyph}
    </Text>
  );
}
