'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api, type InboxItem } from '@/lib/queries';
import { formatClock } from '@/lib/format';
import { notificationHref, notificationIcon } from '@/lib/notification-routing';
import { Button, EmptyState, H2, IconTile, Page, PageHeader, Segmented, Skeleton, Tag } from '@/components/ui';

const INBOX = ['notifications', 'inbox'];

export default function NotificationsPage() {
  const t = useTranslations('notifications');
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const { data: notifications = [], isLoading, isError } = useQuery({ queryKey: INBOX, queryFn: api.inbox });

  const patch = (update: (n: InboxItem) => InboxItem) => queryClient.setQueryData<InboxItem[]>(INBOX, (prev) => prev?.map(update));
  const refreshCount = () => queryClient.invalidateQueries({ queryKey: ['notifications', 'unread'] });

  const read = useMutation({
    mutationFn: api.readNotification,
    onSuccess: (_data, id) => {
      patch((n) => (n.id === id ? { ...n, isRead: true } : n));
      refreshCount();
    },
  });
  const readAll = useMutation({
    mutationFn: api.readAllNotifications,
    onSuccess: () => {
      patch((n) => ({ ...n, isRead: true }));
      refreshCount();
    },
    onError: () => toast.error(t('markFailed')),
  });

  const open = (n: InboxItem) => {
    if (!n.isRead) read.mutate(n.id);
    const href = notificationHref(n.data);
    if (href) router.push(href);
  };

  const today = new Date().toDateString();
  const isToday = (n: InboxItem) => new Date(n.createdAt).toDateString() === today;
  const unread = notifications.filter((n) => !n.isRead);
  const shown = filter === 'unread' ? unread : notifications;
  const groups = [
    { label: t('today'), items: shown.filter(isToday) },
    { label: t('earlier'), items: shown.filter((n) => !isToday(n)) },
  ].filter((g) => g.items.length > 0);

  return (
    <Page className="max-w-[856px]">
      <PageHeader title={t('pageTitle')} sub={isLoading ? undefined : unread.length > 0 ? t('youHaveUnread', { count: unread.length }) : t('allCaughtUp')} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label={t('filterLabel')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('all') },
            { value: 'unread', label: t('unread') },
          ]}
        />
        {unread.length > 0 && (
          <Button kind="line" icon={CheckCheck} onClick={() => readAll.mutate()} disabled={readAll.isPending}>
            {t('markAllRead')}
          </Button>
        )}
      </div>

      {isLoading && <Skeleton className="h-72" />}
      {isError && <EmptyState title={t('loadFailed')} />}
      {!isLoading && !isError && groups.length === 0 && <EmptyState icon={Bell} title={filter === 'unread' ? t('noUnread') : t('noNotifications')} body={t('noneYetMessage')} />}

      {groups.map((group) => (
        <section key={group.label} className="flex flex-col gap-3">
          <H2 className="text-xl">{group.label}</H2>
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {group.items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="flex w-full items-start gap-4 px-4 py-4 text-left transition-colors hover:bg-sunk/60 focus-visible:-outline-offset-2 sm:px-5">
                  <IconTile icon={notificationIcon(n.type)} tone={!n.isRead ? 'tile-b' : 'plain'} className="h-11 w-11 rounded-option [&>svg]:h-[21px] [&>svg]:w-[21px]" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="break-words font-semibold">{n.title}</span>
                    <span className="break-words text-[15px] leading-snug text-mute">{n.body}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1.5 whitespace-nowrap text-[13px] text-mute">
                    {isToday(n) ? formatClock(n.createdAt, locale) : new Date(n.createdAt).toLocaleDateString(locale, { month: 'short', day: 'numeric' })}
                    {!n.isRead && <Tag tone="accent">{t('new')}</Tag>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
