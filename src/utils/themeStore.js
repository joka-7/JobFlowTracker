import {
  DARK_QUERY,
  applyTheme,
  readThemePreference,
  resolveTheme,
  saveThemePreference,
  systemPrefersDark,
} from './theme';

/**
 * The one place theme state lives. A store rather than a React context so any
 * component can read it without a provider, and so the theme is applied to the
 * document before React renders (no flash of the wrong theme).
 *
 * State flow: the saved preference ('light' | 'dark' | 'system') plus the OS
 * setting resolve to the applied theme ('light' | 'dark'); `data-theme` on
 * <html> is the only thing the CSS reads.
 */
let state = null;
const listeners = new Set();

function compute(preference) {
  return { preference, theme: resolveTheme(preference, systemPrefersDark()) };
}

export function getThemeState() {
  if (state === null) state = compute(readThemePreference());
  return state;
}

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function commit(next) {
  const current = getThemeState();
  if (next.preference === current.preference && next.theme === current.theme) return;
  state = next;
  applyTheme(next.theme);
  listeners.forEach((listener) => listener());
}

export function setThemePreference(preference) {
  saveThemePreference(preference);
  commit(compute(preference));
}

/** Apply the theme and follow OS changes. Call once, before the first render. */
export function initTheme() {
  applyTheme(getThemeState().theme);
  window.matchMedia?.(DARK_QUERY).addEventListener('change', () => {
    commit(compute(getThemeState().preference));
  });
}
