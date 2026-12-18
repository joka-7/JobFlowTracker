import { useSyncExternalStore } from 'react';
import { getThemeState, setThemePreference, subscribeTheme } from '../utils/themeStore';

/** `{ preference, theme, setPreference }` — see utils/themeStore.js for the flow. */
export function useTheme() {
  const { preference, theme } = useSyncExternalStore(subscribeTheme, getThemeState);
  return { preference, theme, setPreference: setThemePreference };
}
