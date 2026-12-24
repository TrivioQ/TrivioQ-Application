'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { makeAPICallV1 } from '@/lib/api';
import { useAuth } from '@/context/auth-provider';
import { useConfirm } from '@/components/confirm-modal';
import { CategoryPicker } from '@/components/category-picker';
import { NotificationSettings } from '@/components/notification-settings';
import { Button, Card, Field, H2, cx } from '@/components/ui';
import { useThemeChoice } from '@/hooks/use-theme-choice';
import { MIN_CATEGORIES, localHHMMToUtc, windowIsoToLocalHHMM } from '@trivioq/shared-types';

function Section({ id, title, desc, children }: { id: string; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <Card className="flex scroll-mt-6 flex-col gap-[18px]">
      <div className="flex flex-col gap-1">
        <H2 id={id} className="scroll-mt-10 text-[21px]">
          {title}
        </H2>
        {desc && <p className="text-[15px] text-mute">{desc}</p>}
      </div>
      {children}
    </Card>
  );
}

function AppearancePicker() {
  const t = useTranslations('theme');
  const { theme, choose } = useThemeChoice();
  const options = [
    { value: 'light', icon: Sun },
    { value: 'dark', icon: Moon },
    { value: 'system', icon: Monitor },
  ] as const;
  return (
    <div role="group" aria-label={t('label')} className="grid grid-cols-3 gap-3">
      {options.map(({ value, icon: Icon }) => (
        <button key={value} type="button" aria-pressed={theme === value} onClick={() => choose(value)} className={cx('flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-option border-2 text-[15px] font-semibold transition-colors', theme === value ? 'border-action bg-accent-soft' : 'border-line hover:border-control')}>
          <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
          {t(value)}
        </button>
      ))}
    </div>
  );
}

export function SettingsForm({ initialUser }: { initialUser: any }) {
  const router = useRouter();
  const { user } = useAuth();
  const t = useTranslations('settings');
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [categoriesPending, setCategoriesPending] = useState(false);
  const confirm = useConfirm();

  // TEMPORARILY HIDDEN: difficulty selection is locked to fixed defaults for all users
  const DEFAULT_DIFFICULTY = { EASY: 20, MEDIUM: 70, HARD: 10 };

  const [displayName, setDisplayName] = useState(initialUser.displayName || '');
  // The API stores the window in UTC; edit it in the browser's time zone.
  const [activeStart, setActiveStart] = useState(() => windowIsoToLocalHHMM(initialUser.activeWindowStart, '09:00'));
  const [activeEnd, setActiveEnd] = useState(() => windowIsoToLocalHHMM(initialUser.activeWindowEnd, '17:00'));
  const timeZone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';
  const [difficulty] = useState(DEFAULT_DIFFICULTY);

  // Saved categories are keyed by name in preferences.categoryPercentages.
  const savedCategoryNames = useMemo<string[]>(() => {
    const cp = (initialUser?.preferences as any)?.categoryPercentages;
    return cp && typeof cp === 'object' ? Object.keys(cp) : [];
  }, [initialUser]);

  const [selectedCategories, setSelectedCategories] = useState<string[]>(savedCategoryNames);

  // Password change state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const isEmailUser = user?.providers?.includes('password');

  const buildEqualWeightCategoryPercentages = (names: string[]): Record<string, number> => {
    if (names.length === 0) return {};
    const w = 1 / names.length;
    return Object.fromEntries(names.map((n) => [n, w]));
  };

  const handleUpdatePreferences = async (e: React.FormEvent) => {
    e.preventDefault();

    const total = Object.values(difficulty).reduce((a, b) => a + b, 0);
    if (Math.abs(total - 100) > 0.1) {
      toast.error(t('validationError'));
      return;
    }

    setIsPending(true);
    try {
      await makeAPICallV1('users/preferences', {
        method: 'PUT',
        // Only the fields this form edits — the API merges them, so the user's
        // theme and category selection are left untouched.
        body: {
          ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
          activeWindowStart: localHHMMToUtc(activeStart),
          activeWindowEnd: localHHMMToUtc(activeEnd),
          difficultyPercentages: difficulty,
        },
      });
      toast.success(t('preferencesSaved'));
      queryClient.invalidateQueries({ queryKey: ['userProfile'] });
      queryClient.invalidateQueries({ queryKey: ['today'] });
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || t('preferencesFailed'));
    } finally {
      setIsPending(false);
    }
  };

  const handleSaveCategories = async () => {
    if (selectedCategories.length < MIN_CATEGORIES) {
      toast.error(t('minCategories', { count: MIN_CATEGORIES }));
      return;
    }
    setCategoriesPending(true);
    try {
      await makeAPICallV1('users/preferences', {
        method: 'PUT',
        body: {
          categoryPercentages: buildEqualWeightCategoryPercentages(selectedCategories),
        },
      });
      toast.success(t('preferencesSaved'));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || t('preferencesFailed'));
    } finally {
      setCategoriesPending(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (newPassword !== confirmPassword) {
      toast.error(t('passwordsDontMatch'));
      return;
    }

    setIsPending(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || t('passwordUpdateFailed'));

      toast.success(t('passwordUpdated'));
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err.message || t('passwordUpdateFailed'));
    } finally {
      setIsPending(false);
    }
  };

  const handleDeleteAccount = async () => {
    const ok = await confirm({
      title: t('deleteModalTitle'),
      message: t('deleteModalMessage'),
      confirmLabel: t('deleteConfirmLabel'),
      cancelLabel: t('deleteCancelLabel'),
      isDestructive: true,
    });
    if (!ok) return;
    setIsPending(true);
    try {
      // 1. Delete from backend
      await makeAPICallV1('auth', { method: 'DELETE' });

      // 2. Local cleanup is handled by redirecting or signing out
      toast.info(t('accountDeleted'));
      window.location.href = '/';
    } catch (err: any) {
      toast.error(err.message || t('deleteAccountFailed'));
    } finally {
      setIsPending(false);
    }
  };

  const sections = [
    { id: 'profile', label: t('displayNameTitle') },
    { id: 'appearance', label: t('appearanceTitle') },
    { id: 'active-time', label: t('activeTimeTitle') },
    { id: 'notifications', label: t('notifications.title') },
    { id: 'categories', label: t('categoriesTitle') },
    ...(isEmailUser ? [{ id: 'password', label: t('changePasswordTitle') }] : []),
    { id: 'delete-account', label: t('dangerZoneTitle') },
  ];
  const pair = 'grid gap-4 sm:grid-cols-2';

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[170px_minmax(0,1fr)] lg:gap-8">
      <nav aria-label={t('sectionsLabel')} className="hidden flex-col gap-0.5 lg:sticky lg:top-9 lg:flex">
        {sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="flex min-h-11 items-center rounded-control px-3 text-[15px] font-medium hover:bg-sunk">
            {s.label}
          </a>
        ))}
      </nav>

      <div className="flex min-w-0 flex-col gap-5">
        <Section id="profile" title={t('displayNameTitle')} desc={t('displayNameDesc')}>
          <form onSubmit={handleUpdatePreferences} className="flex flex-col items-start gap-[18px]">
            <div className={cx(pair, 'w-full')}>
              <Field id="display-name" label={t('displayNameLabel')} autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              {initialUser.dateOfBirth && <Field id="date-of-birth" label={t('dateOfBirthLabel')} readOnly value={initialUser.dateOfBirth} help={t('dateOfBirthReadOnly')} />}
            </div>
            <Button type="submit" disabled={isPending}>
              {isPending ? t('saving') : t('updateName')}
            </Button>
          </form>
        </Section>

        <Section id="appearance" title={t('appearanceTitle')}>
          <AppearancePicker />
        </Section>

        <Section id="active-time" title={t('activeTimeTitle')} desc={t('activeTimeDesc')}>
          <form onSubmit={handleUpdatePreferences} className="flex flex-col items-start gap-[18px]">
            <div className={cx(pair, 'w-full')}>
              <Field id="active-start" label={t('startTimeLabel')} type="time" required value={activeStart} onChange={(e) => setActiveStart(e.target.value)} />
              <Field id="active-end" label={t('endTimeLabel')} type="time" required value={activeEnd} onChange={(e) => setActiveEnd(e.target.value)} />
            </div>
            <p className="text-sm text-mute" suppressHydrationWarning>
              {t('timeZoneHint', { tz: timeZone })}
            </p>
            <Button type="submit" disabled={isPending}>
              {isPending ? t('saving') : t('saveTimeSettings')}
            </Button>
          </form>
        </Section>

        <Section id="notifications" title={t('notifications.title')} desc={t('notifications.desc')}>
          <NotificationSettings />
        </Section>

        {/* Difficulty preferences are temporarily hidden: fixed defaults used for all users (Easy:20%, Medium:70%, Hard:10%) */}

        <Section id="categories" title={t('categoriesTitle')} desc={t('categoriesDesc', { count: MIN_CATEGORIES })}>
          <CategoryPicker selected={selectedCategories} onChange={setSelectedCategories} preview={14} />
          <Button className="self-start" onClick={handleSaveCategories} disabled={categoriesPending || selectedCategories.length < MIN_CATEGORIES}>
            {categoriesPending ? t('saving') : t('saveCategories')}
          </Button>
        </Section>

        {isEmailUser && (
          <Section id="password" title={t('changePasswordTitle')}>
            <form onSubmit={handleChangePassword} className="flex flex-col items-start gap-4">
              <div className={cx(pair, 'w-full')}>
                <Field id="current-password" label={t('currentPasswordLabel')} type="password" autoComplete="current-password" required value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} />
              </div>
              <div className={cx(pair, 'w-full')}>
                <Field id="new-password" label={t('newPasswordLabel')} type="password" autoComplete="new-password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <Field id="confirm-password" label={t('confirmPasswordLabel')} type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
              <Button type="submit" disabled={isPending}>
                {t('updatePassword')}
              </Button>
            </form>
          </Section>
        )}

        <Section id="delete-account" title={t('dangerZoneTitle')} desc={t('dangerZoneDesc')}>
          <Button kind="bad" icon={Trash2} className="self-start" onClick={handleDeleteAccount} disabled={isPending}>
            {t('deleteAccount')}
          </Button>
        </Section>
      </div>
    </div>
  );
}
