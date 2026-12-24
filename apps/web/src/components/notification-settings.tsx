'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { NotificationPreferences } from '@trivioq/shared-types';
import { api } from '@/lib/queries';
import { Skeleton, cx } from './ui';
import { WebPushSubscription } from './web-push-subscription';

const TYPES: (keyof NotificationPreferences)[] = ['triviaDrop', 'streakReminder', 'socialActivity', 'subscriptionReminder', 'offerPromotion', 'enableEmailNotification'];

function Toggle({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button id={id} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cx('relative inline-flex h-7 w-[46px] shrink-0 items-center rounded-full transition-colors before:absolute before:-inset-2', checked ? 'bg-action' : 'bg-control')}>
      <span className={cx('inline-block h-[22px] w-[22px] rounded-full bg-surface transition-transform', checked ? 'translate-x-[21px]' : 'translate-x-[3px]')} />
    </button>
  );
}

/** Browser push opt-in plus per-type notification toggles (saved immediately). */
export function NotificationSettings() {
  const t = useTranslations('settings.notifications');
  const queryClient = useQueryClient();
  const { data: prefs } = useQuery({ queryKey: ['notificationPrefs'], queryFn: api.notificationPrefs });

  const mutation = useMutation({
    mutationFn: api.updateNotificationPrefs,
    onMutate: async (patch) => {
      const previous = queryClient.getQueryData<NotificationPreferences>(['notificationPrefs']);
      queryClient.setQueryData(['notificationPrefs'], { ...previous, ...patch });
      return { previous };
    },
    onError: (_err, _patch, ctx) => {
      queryClient.setQueryData(['notificationPrefs'], ctx?.previous);
      toast.error(t('saveFailed'));
    },
  });

  return (
    <>
      <WebPushSubscription />
      {prefs ? (
        <ul className="-my-1 divide-y divide-line">
          {TYPES.map((key) => (
            <li key={key} className="flex items-center justify-between gap-4 py-3.5">
              <label htmlFor={`notif-${key}`} className="flex-1 cursor-pointer">
                <span className="block font-semibold">{t(`${key}`)}</span>
                <span className="block text-sm text-mute">{t(`${key}Sub`)}</span>
              </label>
              <Toggle id={`notif-${key}`} label={t(`${key}`)} checked={!!prefs[key]} onChange={(v) => mutation.mutate({ [key]: v })} />
            </li>
          ))}
        </ul>
      ) : (
        <Skeleton className="h-72" />
      )}
    </>
  );
}
