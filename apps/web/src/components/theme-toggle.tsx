'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useThemeChoice } from '@/hooks/use-theme-choice';

/** Flips between light and dark. Settings → Appearance also offers "System". */
export function ThemeToggle() {
  const t = useTranslations('theme');
  const { choose } = useThemeChoice();

  return (
    <button type="button" aria-label={t('toggle')} title={t('toggle')} onClick={() => choose(document.documentElement.classList.contains('dark') ? 'light' : 'dark')} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-ink transition-colors hover:bg-sunk">
      <Moon className="h-5 w-5 dark:hidden" aria-hidden="true" />
      <Sun className="hidden h-5 w-5 dark:block" aria-hidden="true" />
    </button>
  );
}
