import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';

const ORDER = ['system', 'light', 'dark'];
const ICONS = { system: Monitor, light: Sun, dark: Moon };

/**
 * One button that cycles system → light → dark and shows the current choice.
 * `variant="mobile"` renders the overflow-menu row, like LanguageSwitcher.
 */
export default function ThemeToggle({ variant = 'desktop', onSelect, accentClassName = 'text-blue-100' }) {
  const { t } = useTranslation();
  const { preference, setPreference } = useTheme();
  const Icon = ICONS[preference];
  const label = t(`theme.${preference}`, preference);
  const title = `${t('theme.label', 'Theme')}: ${label}`;

  const cycle = () => {
    setPreference(ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length]);
    onSelect?.();
  };

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        onClick={cycle}
        aria-label={title}
        className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-600 border-b border-gray-100 dark:border-gray-700"
      >
        <Icon size={16} className="text-gray-400 dark:text-gray-500" /> {title}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={title}
      title={title}
      className={`hidden md:flex items-center justify-center p-2 rounded-lg bg-white/10 border border-white/20 hover:bg-white/20 ${accentClassName}`}
    >
      <Icon size={16} />
    </button>
  );
}
