import { useColorScheme } from 'react-native';

export const palette = {
  dark: {
    bg: '#0E0F12',
    surface: '#17191E',
    surfaceAlt: '#1F2229',
    border: '#2A2E37',
    text: '#F3F1EC',
    textMuted: '#9A9FA8',
    accent: '#D9B86A',
    accentSoft: 'rgba(217,184,106,0.16)',
    success: '#7FC8A0',
    danger: '#E07A7A',
    info: '#8FB3E0',
  },
  light: {
    bg: '#F7F5F0',
    surface: '#FFFFFF',
    surfaceAlt: '#EFECE5',
    border: '#E2DED5',
    text: '#17191E',
    textMuted: '#6B7079',
    accent: '#B4913F',
    accentSoft: 'rgba(180,145,63,0.14)',
    success: '#3E9B6A',
    danger: '#C85656',
    info: '#4C7FBF',
  },
};

export type Colors = typeof palette.dark;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;
export const font = {
  title: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '600' as const, letterSpacing: -0.3 },
  h3: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 23 },
  small: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '600' as const, letterSpacing: 0.6, textTransform: 'uppercase' as const },
};

export function useColors(): Colors {
  const scheme = useColorScheme();
  return scheme === 'light' ? palette.light : palette.dark;
}
