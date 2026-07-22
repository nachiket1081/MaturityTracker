export const theme = {
  bg: '#0B1220',
  surface: '#121A2E',
  surfaceAlt: '#1A2440',
  border: '#233055',
  text: '#F5F7FB',
  textMuted: '#9AA6C2',
  primary: '#3B82F6',
  primaryDark: '#2563EB',
  primaryLight: '#60A5FA',
  accent: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  fd: '#3B82F6',
  rd: '#10B981',
  textSecondary: '#B8B8B8',
} as const;

export type Theme = typeof theme;
