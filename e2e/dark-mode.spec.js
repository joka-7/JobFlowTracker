import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Dark theme: header toggle, persistence, following the OS setting, and the
 * same WCAG 2.1 AA audit the light theme gets (see accessibility.spec.js).
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/**
 * Start in Task Manager with the welcome modal dismissed. Unlike
 * initTasksApp this seeds once per tab, so a reload keeps what the test saved.
 */
async function seedTasksApp(page, extra = {}) {
  await page.addInitScript((values) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    localStorage.setItem('appMode', 'tasks');
    localStorage.setItem('hasCompletedOnboarding_tasks', '1');
    Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, value));
  }, extra);
}

const appliedTheme = (page) => page.evaluate(() => document.documentElement.dataset.theme);

async function expectNoViolations(page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = results.violations.map(v => (
    `${v.id} (${v.impact}): ${v.description}\n  ${v.nodes.map(n => n.target.join(' ')).join('\n  ')}`
  )).join('\n\n');
  expect(results.violations, summary).toEqual([]);
}

test.describe('Dark Mode', () => {
  test('cycles system, light and dark from the header and saves the choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await seedTasksApp(page);
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /Theme:/ }).first();

    await toggle.click();
    expect(await appliedTheme(page)).toBe('light');
    await toggle.click();
    expect(await appliedTheme(page)).toBe('dark');
    expect(await page.evaluate(() => localStorage.getItem('themePreference'))).toBe('dark');
  });

  test('keeps the saved choice after a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await seedTasksApp(page, { themePreference: 'dark' });
    await page.goto('/');
    expect(await appliedTheme(page)).toBe('dark');

    await page.reload();

    expect(await appliedTheme(page)).toBe('dark');
  });

  test('follows the OS setting until the user chooses', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await seedTasksApp(page);
    await page.goto('/');
    expect(await appliedTheme(page)).toBe('dark');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => appliedTheme(page)).toBe('light');
  });

  test('a saved light choice wins over a dark OS', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await seedTasksApp(page, { themePreference: 'light' });
    await page.goto('/');
    expect(await appliedTheme(page)).toBe('light');
  });

  test('task board has no WCAG violations in dark', async ({ page }) => {
    await seedTasksApp(page, { themePreference: 'dark' });
    await page.goto('/');
    await page.getByRole('button', { name: /Add Task/i }).first().waitFor();
    await expectNoViolations(page);
  });

  test('add-task form is usable in dark', async ({ page }) => {
    await seedTasksApp(page, { themePreference: 'dark' });
    await page.goto('/');
    await page.getByRole('button', { name: /Add Task/i }).first().click();
    const name = page.getByLabel(/Task name/i);
    await name.fill('Pay the electricity bill');
    await expect(name).toHaveValue('Pay the electricity bill');
  });
});
