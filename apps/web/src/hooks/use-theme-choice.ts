'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/auth-provider';
import { useTheme, type Theme } from '@/context/ThemeContext';
import { makeAPICallV1 } from '@/lib/api';

/**
 * The active theme plus a setter that also saves the choice to the account when
 * signed in. Without the save, `ThemeSync` would restore the old one next visit.
 */
export function useThemeChoice() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const choose = (next: Theme) => {
    setTheme(next);
    if (!user) return;
    makeAPICallV1('users/preferences', { method: 'PUT', body: { theme: next } })
      .then(() => queryClient.invalidateQueries({ queryKey: ['userProfile'] }))
      .catch((err) => console.error('[theme] Failed to save preference:', err));
  };

  return { theme, choose };
}
