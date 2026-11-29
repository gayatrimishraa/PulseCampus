const primaryPlum = '#3D0C3A';
const primaryPlumDark = '#250724';
const primaryPlumLight = '#F4EBF4';

export const Palette = {
  primary: primaryPlum,
  primaryDark: primaryPlumDark,
  primaryLight: primaryPlumLight,

  // Auth dark theme tokens
  authBackground: '#1C0623',
  authCardBackground: '#280B32',
  authInputBackground: 'rgba(255, 255, 255, 0.08)',
  authInputBorder: 'rgba(255, 255, 255, 0.14)',
  authTextPrimary: '#FFFFFF',
  authTextSecondary: '#B9A8C5',
  authPlaceholder: '#8A7A97',

  // App light canvas tokens
  canvas: '#F7F7F9',
  card: '#FFFFFF',
  cardBorder: '#ECECEF',
  textPrimary: '#1A111E',
  textSecondary: '#656272',
  textMuted: '#9895A5',

  // Status colors
  statusOpen: '#D97706',
  statusOpenBg: '#FFFBEB',
  statusInProgress: '#6366F1',
  statusInProgressBg: '#EEF2FF',
  statusResolved: '#059669',
  statusResolvedBg: '#ECFDF5',
  statusRejected: '#DC2626',
  statusRejectedBg: '#FEF2F2',
};

export default {
  light: {
    text: Palette.textPrimary,
    background: Palette.canvas,
    tint: primaryPlum,
    tabIconDefault: '#9895A5',
    tabIconSelected: primaryPlum,
  },
  dark: {
    text: '#FFFFFF',
    background: primaryPlumDark,
    tint: '#FFFFFF',
    tabIconDefault: '#7D7088',
    tabIconSelected: '#FFFFFF',
  },
};

