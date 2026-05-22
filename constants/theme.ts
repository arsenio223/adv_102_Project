/**
 * CLIUCK Chicken Shop - Modern Clean Theme
 */

import { Platform } from 'react-native';

// Modern color palette
const primaryIndigo = '#4F46E5';
const primaryPurple = '#8B5CF6';
const primaryLight = '#A78BFA';
const accentPink = '#EC4899';
const accentTeal = '#14B8A6';
const successGreen = '#10B981';
const warningOrange = '#F59E0B';
const errorRed = '#EF4444';
const backgroundGray = '#F9FAFB';
const cardWhite = '#FFFFFF';
const textDark = '#1F2937';
const textLight = '#6B7280';
const borderGray = '#E5E7EB';

export const Colors = {
  light: {
    text: textDark,
    background: backgroundGray,
    tint: primaryIndigo,
    icon: textLight,
    tabIconDefault: textLight,
    tabIconSelected: primaryIndigo,
    card: cardWhite,
    border: borderGray,
    primary: primaryIndigo,
    primaryPurple: primaryPurple,
    primaryLight: primaryLight,
    secondary: primaryPurple,
    accent: accentPink,
    success: successGreen,
    warning: warningOrange,
    error: errorRed,
  },
  dark: {
    text: '#F9FAFB',
    background: '#1F2937',
    tint: primaryLight,
    icon: '#9CA3AF',
    tabIconDefault: '#9CA3AF',
    tabIconSelected: primaryLight,
    card: '#374151',
    border: '#4B5563',
    primary: primaryLight,
    secondary: primaryPurple,
    success: successGreen,
    warning: warningOrange,
    error: errorRed,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'Inter', 'SF Pro Rounded', system-ui, sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

export const Theme = {
  colors: Colors,
  fonts: Fonts,
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
    circle: 999,
  },
  shadows: {
    small: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    medium: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    large: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 4,
    },
  },
};