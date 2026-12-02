import { THEME_PREFERENCE_KEY } from '../storageKeys';

export const THEME_PREFERENCES = ['light', 'dark', 'system'];

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function isThemePreference(value) {
  return THEME_PREFERENCES.includes(value);
}

/** The saved choice, or 'system' when none is saved or storage is unavailable. */
export function readThemePreference(storage = window.localStorage) {
  try {
    const value = storage.getItem(THEME_PREFERENCE_KEY);
    return isThemePreference(value) ? value : 'system';
  } catch {
    // Storage can throw in private windows; the app then follows the system.
    return 'system';
  }
}

export function saveThemePreference(preference, storage = window.localStorage) {
  if (!isThemePreference(preference)) {
    throw new Error(`Unknown theme preference: ${String(preference)}`);
  }
  try {
    storage.setItem(THEME_PREFERENCE_KEY, preference);
  } catch {
    // Storage can throw in private windows; the choice then lasts this session.
  }
}

export function systemPrefersDark(matchMedia = window.matchMedia?.bind(window)) {
  return Boolean(matchMedia?.(DARK_QUERY).matches);
}

/** 'light' or 'dark' for a preference; 'system' follows the OS setting. */
export function resolveTheme(preference, prefersDark) {
  if (preference === 'system') return prefersDark ? 'dark' : 'light';
  return preference;
}

/** Tailwind's dark variants are keyed on this attribute (see tailwind.config.js). */
export function applyTheme(theme, root = document.documentElement) {
  root.dataset.theme = theme;
}

export { DARK_QUERY };
