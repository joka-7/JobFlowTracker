import { describe, it, expect, vi, beforeEach } from 'vitest';
import { THEME_PREFERENCE_KEY } from '../storageKeys';

function stubMatchMedia(initialDark) {
  let listener = null;
  const query = {
    matches: initialDark,
    addEventListener: (_event, fn) => { listener = fn; },
  };
  window.matchMedia = vi.fn(() => query);
  return {
    setSystemDark(next) {
      query.matches = next;
      listener?.({ matches: next });
    },
  };
}

async function freshStore() {
  vi.resetModules();
  return import('../utils/themeStore');
}

describe('themeStore', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('starts from the system setting when nothing is saved', async () => {
    stubMatchMedia(true);
    const store = await freshStore();
    store.initTheme();
    expect(store.getThemeState()).toEqual({ preference: 'system', theme: 'dark' });
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('lets a saved choice win over the system setting', async () => {
    stubMatchMedia(true);
    localStorage.setItem(THEME_PREFERENCE_KEY, 'light');
    const store = await freshStore();
    store.initTheme();
    expect(store.getThemeState()).toEqual({ preference: 'light', theme: 'light' });
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('applies, saves and announces a new choice', async () => {
    stubMatchMedia(false);
    const store = await freshStore();
    store.initTheme();
    const listener = vi.fn();
    store.subscribeTheme(listener);

    store.setThemePreference('dark');

    expect([
      store.getThemeState(),
      document.documentElement.dataset.theme,
      localStorage.getItem(THEME_PREFERENCE_KEY),
      listener.mock.calls.length,
    ]).toEqual([{ preference: 'dark', theme: 'dark' }, 'dark', 'dark', 1]);
  });

  it('follows the system while the preference is system, and ignores it otherwise', async () => {
    const media = stubMatchMedia(false);
    const store = await freshStore();
    store.initTheme();

    media.setSystemDark(true);
    const followed = store.getThemeState().theme;
    store.setThemePreference('light');
    media.setSystemDark(false);
    media.setSystemDark(true);

    expect([followed, store.getThemeState().theme]).toEqual(['dark', 'light']);
  });

  it('does not announce a change that changes nothing', async () => {
    stubMatchMedia(false);
    const store = await freshStore();
    store.initTheme();
    store.setThemePreference('light');
    const listener = vi.fn();
    store.subscribeTheme(listener);

    store.setThemePreference('light');

    expect(listener).not.toHaveBeenCalled();
  });
});
