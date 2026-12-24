'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Bell, ChartColumn, ChevronRight, CircleQuestionMark, Gem, History, LogOut, RotateCcw, Settings2, type LucideIcon } from 'lucide-react';
import { StreakAndPoints } from '@/components/dashboard/today-view';
import { Avatar, Button, CountBadge, Page, PageHeader, Skeleton } from '@/components/ui';
import { useAuth } from '@/context/auth-provider';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useUnreadCount } from '@/lib/queries';

/** Account hub behind the "You" tab: everything the phone tab bar has no room for. */
export function YouView() {
  const t = useTranslations('nav');
  const { logout } = useAuth();
  const { data: profile } = useUserProfile();
  const { data: unread = 0 } = useUnreadCount();

  const groups: { href: string; label: string; icon: LucideIcon; count?: number }[][] = [
    [
      { href: '/history', label: t('history'), icon: History },
      { href: '/review', label: t('practice'), icon: RotateCcw },
      { href: '/score-history', label: t('scores'), icon: ChartColumn },
    ],
    [
      { href: '/dashboard/notifications', label: t('notifications'), icon: Bell, count: unread },
      { href: '/subscription', label: t('plan'), icon: Gem },
      { href: '/settings', label: t('settings'), icon: Settings2 },
      { href: '/faq', label: t('faq'), icon: CircleQuestionMark },
    ],
  ];
  const name = profile?.displayName || profile?.username || '';

  return (
    <Page className="max-w-[616px]">
      <PageHeader title={t('you')} />
      {profile ? (
        <>
          <div className="flex items-center gap-3.5">
            <Avatar name={name} src={profile.profilePicture} tone="action" className="h-[60px] w-[60px] rounded-[17px] text-[22px]" />
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-semibold">{name}</p>
              <p className="text-[15px] text-mute">{t(`tier.${profile.subscriptionTier}`)}</p>
            </div>
          </div>
          <StreakAndPoints streak={profile.currentStreak} points={profile.cumulativeScore} />
        </>
      ) : (
        <Skeleton className="h-[120px]" />
      )}
      {groups.map((links) => (
        <nav key={links[0].href} aria-label={links[0].label} className="divide-y divide-line rounded-card border border-line bg-surface px-4">
          {links.map(({ href, label, icon: Icon, count }) => (
            <Link key={href} href={href} className="flex min-h-[54px] items-center gap-3.5 font-medium hover:text-accent">
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <CountBadge count={count} label={t('unread', { count: count ?? 0 })} />
              <ChevronRight className="h-[18px] w-[18px] text-mute" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      ))}
      <Button kind="line" icon={LogOut} onClick={logout}>
        {t('logout')}
      </Button>
    </Page>
  );
}
