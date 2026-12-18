import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '../i18n';
import ThemeToggle from '../components/ThemeToggle';
import { setThemePreference } from '../utils/themeStore';
import { THEME_PREFERENCE_KEY } from '../storageKeys';

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    setThemePreference('system');
  });

  it('cycles system, light, dark and back, saving each choice', () => {
    render(<ThemeToggle />);
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(screen.getByRole('button'));
      seen.push(localStorage.getItem(THEME_PREFERENCE_KEY));
    }
    expect(seen).toEqual(['light', 'dark', 'system', 'light']);
  });

  it('names the current choice in its label', () => {
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').getAttribute('aria-label')).toMatch(/light/i);
  });

  it.each([['desktop'], ['mobile']])('renders the %s variant as a button', (variant) => {
    render(<ThemeToggle variant={variant} />);
    expect(screen.getByRole('button')).toBeTruthy();
  });
});
