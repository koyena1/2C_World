/** Theme configuration shared by the provider, hooks and components. */

export const THEME_STORAGE_KEY = '2coms_theme';
export const DEFAULT_THEME = 'dark';

export const isThemeMode = (value) =>
  value === 'light' || value === 'dark';
