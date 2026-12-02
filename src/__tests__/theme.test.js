import { describe, it, expect } from 'vitest';
import {
  applyTheme,
  readThemePreference,
  resolveTheme,
  saveThemePreference,
  systemPrefersDark,
} from '../utils/theme';
import { THEME_PREFERENCE_KEY } from '../storageKeys';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => { data[key] = String(value); },
    data,
  };
}

const throwingStorage = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('blocked'); },
};

describe('readThemePreference', () => {
  it.each([
    ['saved light', { [THEME_PREFERENCE_KEY]: 'light' }, 'light'],
    ['saved dark', { [THEME_PREFERENCE_KEY]: 'dark' }, 'dark'],
    ['saved system', { [THEME_PREFERENCE_KEY]: 'system' }, 'system'],
    ['nothing saved', {}, 'system'],
    ['an unknown value', { [THEME_PREFERENCE_KEY]: 'sepia' }, 'system'],
  ])('returns the right preference for %s', (_label, stored, expected) => {
    expect(readThemePreference(memoryStorage(stored))).toBe(expected);
  });

  it('falls back to system when storage is unavailable', () => {
    expect(readThemePreference(throwingStorage)).toBe('system');
  });
});

describe('saveThemePreference', () => {
  it('stores a valid preference under the theme key', () => {
    const storage = memoryStorage();
    saveThemePreference('dark', storage);
    expect(storage.data[THEME_PREFERENCE_KEY]).toBe('dark');
  });

  it('rejects an unknown preference instead of storing it', () => {
    const storage = memoryStorage();
    expect(() => saveThemePreference('sepia', storage)).toThrow('Unknown theme preference: sepia');
    expect(storage.data[THEME_PREFERENCE_KEY]).toBeUndefined();
  });

  it('does not throw when storage is unavailable', () => {
    expect(() => saveThemePreference('dark', throwingStorage)).not.toThrow();
  });
});

describe('systemPrefersDark', () => {
  it.each([
    [() => ({ matches: true }), true],
    [() => ({ matches: false }), false],
    [undefined, false],
  ])('reports %#', (matchMedia, expected) => {
    expect(systemPrefersDark(matchMedia)).toBe(expected);
  });
});

describe('resolveTheme', () => {
  it.each([
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['system', true, 'dark'],
    ['system', false, 'light'],
  ])('maps preference %s with prefersDark=%s to %s', (preference, prefersDark, expected) => {
    expect(resolveTheme(preference, prefersDark)).toBe(expected);
  });
});

describe('applyTheme', () => {
  it('sets data-theme on the given root', () => {
    const root = document.createElement('html');
    applyTheme('dark', root);
    expect(root.dataset.theme).toBe('dark');
  });
});
