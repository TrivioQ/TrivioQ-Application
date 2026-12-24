'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Bell, CalendarCheck2, ChartColumn, CircleUserRound, Gem, History, LogOut, RotateCcw, Settings2, Trophy, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/context/auth-provider';
import { useFriendships } from '@/hooks/use-friendships';
import { useUserProfile } from '@/hooks/use-user-profile';
import { stripLocale } from '@/lib/format';
import { useUnreadCount } from '@/lib/queries';
import { ThemeToggle } from './theme-toggle';
import { Avatar, ButtonLink, CountBadge, IconButton, cx } from './ui';

/** Screens that bring their own header: sign-in, sign-up and onboarding. */
const BARE_ROUTES = ['/login', '/signup', '/get-started'];
/** Screens that use the sidebar when signed in. */
const APP_ROUTES = ['/dashboard', '/history', '/review', '/friends', '/leaderboard', '/score-history', '/settings', '/subscription', '/you'];

const matches = (path: string, routes: string[]) => routes.some((r) => path === r || path.startsWith(`${r}/`));

export function Brand({ href = '/', className }: { href?: string; className?: string }) {
  const t = useTranslations('nav');
  return (
    <Link href={href} className={cx('inline-flex min-h-11 items-center gap-2.5 rounded-control font-display text-[22px] font-bold text-ink', className)}>
      <img src="/logo.png" alt="" width={34} height={34} className="h-[34px] w-[34px]" />
      {t('brandName')}
    </Link>
  );
}

// ── Signed-in shell ───────────────────────────────────────────────────────────

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  countLabel?: string;
}

function SideLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined} className={cx('flex min-h-11 items-center gap-3 rounded-control px-3 text-[15px] transition-colors', active ? 'bg-accent-soft font-bold text-accent' : 'font-medium text-ink hover:bg-sunk')}>
      <Icon className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
      <span className="flex-1">{item.label}</span>
      <CountBadge count={item.count} label={item.countLabel ?? ''} />
    </Link>
  );
}

function AppLayout({ path, children }: { path: string; children: ReactNode }) {
  const t = useTranslations('nav');
  const { user, logout } = useAuth();
  const { data: profile } = useUserProfile();
  const { data: friendships } = useFriendships();
  const { data: unread = 0 } = useUnreadCount();
  const requests = friendships?.incomingRequests.length ?? 0;
  const requestsLabel = t('pendingRequests', { count: requests });
  const unreadLabel = t('unread', { count: unread });

  const main: NavItem[] = [
    { href: '/dashboard', label: t('today'), icon: CalendarCheck2 },
    { href: '/history', label: t('history'), icon: History },
    { href: '/review', label: t('practice'), icon: RotateCcw },
    { href: '/friends', label: t('friends'), icon: Users, count: requests, countLabel: requestsLabel },
    { href: '/leaderboard', label: t('leaderboard'), icon: Trophy },
    { href: '/score-history', label: t('scores'), icon: ChartColumn },
  ];
  const account: NavItem[] = [
    { href: '/dashboard/notifications', label: t('notifications'), icon: Bell, count: unread, countLabel: unreadLabel },
    { href: '/subscription', label: t('plan'), icon: Gem },
    { href: '/settings', label: t('settings'), icon: Settings2 },
  ];
  const tabs: NavItem[] = [
    { href: '/dashboard', label: t('today'), icon: CalendarCheck2 },
    { href: '/friends', label: t('friends'), icon: Users, count: requests, countLabel: requestsLabel },
    { href: '/leaderboard', label: t('board'), icon: Trophy },
    { href: '/you', label: t('you'), icon: CircleUserRound, count: unread, countLabel: unreadLabel },
  ];
  const name = profile?.displayName || profile?.username || user?.displayName || user?.email || '';
  // On phones everything without its own tab lives under "You".
  const activeTab = tabs.find((tab) => tab.href === path)?.href ?? '/you';

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 rounded-control bg-action px-4 py-3 font-semibold text-action-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        {t('skip')}
      </a>

      <aside className="sticky top-0 hidden h-screen flex-col gap-6 overflow-y-auto border-r border-line bg-surface px-4 py-5 lg:flex">
        <div className="flex items-center justify-between pl-2">
          <Brand href="/dashboard" />
          <ThemeToggle />
        </div>
        <nav aria-label={t('mainNav')} className="flex flex-col gap-1">
          {main.map((item) => (
            <SideLink key={item.href} item={item} active={path === item.href} />
          ))}
        </nav>
        <nav aria-label={t('accountNav')} className="flex flex-col gap-1 border-t border-line pt-5">
          {account.map((item) => (
            <SideLink key={item.href} item={item} active={path === item.href} />
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 pl-2">
          <Avatar name={name} src={profile?.profilePicture} tone="action" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{name}</p>
            {profile && <p className="text-[13px] text-mute">{t(`tier.${profile.subscriptionTier}`)}</p>}
          </div>
          <IconButton icon={LogOut} label={t('logout')} onClick={logout} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-[84px] lg:pb-0">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-1.5 lg:hidden">
          <Brand href="/dashboard" />
          <ThemeToggle />
        </header>
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
      </div>

      <nav aria-label={t('mainNav')} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-surface px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 lg:hidden">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.href;
          return (
            <Link key={tab.href} href={tab.href} aria-current={path === tab.href ? 'page' : undefined} className={cx('relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-control text-[13px]', active ? 'font-bold text-accent' : 'font-medium text-mute')}>
              <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
              {tab.label}
              <span className="absolute left-1/2 top-0.5 ml-3">
                <CountBadge count={tab.count} label={tab.countLabel ?? ''} />
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

// ── Public shell ──────────────────────────────────────────────────────────────

export function SiteLayout({ path, signedIn, children }: { path: string; signedIn: boolean; children: ReactNode }) {
  const t = useTranslations('nav');
  const tf = useTranslations('footer');
  const year = new Date().getFullYear();

  const headerLinks = [
    { href: '/leaderboard', label: t('leaderboard') },
    { href: '/faq', label: t('faq') },
  ];
  const footerLinks = [...headerLinks, { href: '/privacy', label: tf('privacy') }, { href: '/terms', label: tf('terms') }];

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-50 rounded-control bg-action px-4 py-3 font-semibold text-action-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        {t('skip')}
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-7 gap-y-1 px-4 py-3 sm:px-6">
          <Brand />
          <nav aria-label={t('mainNav')} className="order-last flex w-full gap-5 sm:order-none sm:w-auto sm:flex-1">
            {headerLinks.map((l) => (
              <Link key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined} className={cx('inline-flex min-h-11 items-center text-[15px] font-semibold hover:text-accent', path === l.href ? 'text-accent' : 'text-ink')}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            {signedIn ? (
              <ButtonLink href="/dashboard" className="!min-h-11">
                {t('openApp')}
              </ButtonLink>
            ) : (
              <>
                <Link href="/login" className="inline-flex min-h-11 items-center whitespace-nowrap px-2 text-[15px] font-semibold hover:text-accent sm:px-3">
                  {t('login')}
                </Link>
                <ButtonLink href="/signup" className="!min-h-11 whitespace-nowrap !px-3.5 sm:!px-[18px]">
                  {t('signup')}
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-8 sm:px-6">
          <Brand />
          <nav aria-label={t('footerNav')} className="flex flex-wrap gap-x-6 gap-y-1">
            {footerLinks.map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center text-[15px] hover:text-accent">
                {l.label}
              </Link>
            ))}
          </nav>
          <p className="text-sm text-mute">{tf('copyright', { year })}</p>
        </div>
      </footer>
    </div>
  );
}

/** Picks the frame around a page from the route and whether the visitor is signed in. */
export function AppShell({ hasSession, children }: { hasSession: boolean; children: ReactNode }) {
  const path = stripLocale(usePathname());
  const { user, isLoading } = useAuth();
  // Trust the session cookie until the profile request settles, so the frame doesn't jump on load.
  const signedIn = !!user || (isLoading && hasSession);

  if (matches(path, BARE_ROUTES)) return <main id="main">{children}</main>;
  if (signedIn && matches(path, APP_ROUTES)) return <AppLayout path={path}>{children}</AppLayout>;
  return (
    <SiteLayout path={path} signedIn={signedIn}>
      {children}
    </SiteLayout>
  );
}
