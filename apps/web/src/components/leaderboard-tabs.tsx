'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Clock3, Flame, Trophy } from 'lucide-react';
import { useLeaderboardPosition } from '@/lib/queries';
import { useUserProfile } from '@/hooks/use-user-profile';
import { nextMonthReset, nextWeekReset } from '@/lib/format';
import { Avatar, EmptyState, Segmented, cx } from './ui';

export interface LeaderboardUser {
  rank?: number;
  id: string;
  username: string;
  displayName: string | null;
  cumulativeScore: number;
  currentStreak: number;
}

type Board = Record<'weekly' | 'monthly' | 'alltime', LeaderboardUser[]>;

/** Podium steps by finishing place. */
const STEPS = ['h-[104px] sm:h-[132px] bg-action text-action-fg', 'h-[80px] sm:h-[100px] bg-tile-b text-tile-ink', 'h-[60px] sm:h-[76px] bg-tile-c text-tile-ink'];

export function LeaderboardTabs({ initialData, isLoggedIn }: { initialData: { global: Board; friends: Board }; isLoggedIn: boolean }) {
  const t = useTranslations('leaderboard');
  const locale = useLocale();
  const [period, setPeriod] = useState<keyof Board>('weekly');
  const [scope, setScope] = useState<'global' | 'friends'>('global');
  const { data: me } = useUserProfile();
  const { data: position } = useLeaderboardPosition(scope, period, isLoggedIn);

  // Depends on the viewer's time zone, so it is filled in after hydration.
  const [ends, setEnds] = useState('');
  useEffect(() => {
    if (period === 'alltime') return setEnds(t('neverResets'));
    const reset = period === 'weekly' ? nextWeekReset() : nextMonthReset();
    setEnds(t('periodEnds', { date: reset.toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) }));
  }, [period, locale, t]);

  // Ties share a rank (from the API); fall back to position for older responses.
  const rows = initialData[scope][period].map((u, i) => ({ ...u, rank: u.rank ?? i + 1, name: u.displayName || u.username }));
  const podium = rows.length >= 3 ? [rows[1], rows[0], rows[2]] : [];
  const rest = podium.length ? rows.slice(3) : rows;
  const meVisible = !!me && rows.some((u) => u.id === me.id);
  const cell = 'px-3 py-3 sm:px-4';

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Segmented
            label={t('periodLabel')}
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'weekly', label: t('weekly') },
              { value: 'monthly', label: t('monthly') },
              { value: 'alltime', label: t('allTime') },
            ]}
          />
          {isLoggedIn && (
            <Segmented
              label={t('playersLabel')}
              value={scope}
              onChange={setScope}
              options={[
                { value: 'global', label: t('global') },
                { value: 'friends', label: t('friends') },
              ]}
            />
          )}
        </div>
        <span className="inline-flex min-h-6 items-center gap-2 text-[15px] text-mute">
          <Clock3 className="h-[17px] w-[17px]" aria-hidden="true" />
          {ends}
        </span>
      </div>

      {rows.length === 0 && <EmptyState icon={Trophy} title={t('noData')} body={scope === 'friends' ? t('noDataFriends') : t('noDataBody')} />}

      {podium.length > 0 && (
        <ol className="grid grid-cols-3 items-end gap-2 sm:gap-3">
          {podium.map((u, i) => {
            const place = [1, 0, 2][i];
            return (
              <li key={u.id} className="flex min-w-0 flex-col items-center gap-1.5 text-center" style={{ order: i }}>
                <Avatar name={u.name} tone="surface" className="h-12 w-12 rounded-[14px] text-lg sm:h-14 sm:w-14 sm:rounded-2xl sm:text-xl" />
                <strong className="w-full truncate font-semibold">{me?.id === u.id ? t('you') : u.name}</strong>
                <span className="text-[15px] text-mute">{t('pointsCount', { count: u.cumulativeScore })}</span>
                <span aria-label={t('rankA11y', { rank: u.rank })} role="img" className={cx('w-full rounded-t-[14px] pt-3 font-display text-[26px] font-bold leading-none sm:text-[32px]', STEPS[place])}>
                  {u.rank}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {rest.length > 0 && (
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <table className="w-full table-fixed text-left">
            <thead className="border-b border-line text-sm text-mute">
              <tr>
                <th scope="col" className={cx(cell, 'w-16 font-semibold sm:w-24')}>
                  {t('rankHeader')}
                </th>
                <th scope="col" className={cx(cell, 'font-semibold')}>
                  {t('playerHeader')}
                </th>
                <th scope="col" className={cx(cell, 'hidden w-32 text-right font-semibold sm:table-cell')}>
                  {t('streakHeader')}
                </th>
                <th scope="col" className={cx(cell, 'w-24 text-right font-semibold sm:w-32')}>
                  {t('scoreHeader')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rest.map((u) => {
                const isMe = me?.id === u.id;
                return (
                  <tr key={u.id} aria-current={isMe ? 'true' : undefined} className={isMe ? 'bg-accent-soft' : undefined}>
                    <td className={cx(cell, 'font-display text-[17px] font-semibold')}>{u.rank}</td>
                    <th scope="row" className={cx(cell, isMe ? 'font-bold' : 'font-medium')}>
                      <span className="flex min-w-0 items-center gap-3">
                        <Avatar name={u.name} className="h-9 w-9 rounded-control text-sm" />
                        <span className="min-w-0">
                          <span className="block truncate">{u.name}</span>
                          <span className="block truncate text-[13px] font-normal text-mute">@{u.username}</span>
                        </span>
                      </span>
                    </th>
                    <td className={cx(cell, 'hidden text-right sm:table-cell')}>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-hot">
                        <Flame className="h-4 w-4" aria-hidden="true" />
                        {u.currentStreak}
                      </span>
                    </td>
                    <td className={cx(cell, 'text-right font-display text-[17px] font-bold tabular-nums')}>{u.cumulativeScore.toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {isLoggedIn && me && !meVisible && position && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card bg-action px-5 py-4 text-action-fg">
          <span className="font-display text-[26px] font-bold">{position.rank ? t('ordinal', { rank: position.rank }) : '–'}</span>
          <div className="min-w-[180px] flex-1">
            <strong className="block font-semibold">{t('yourPosition')}</strong>
            <span className="text-[15px]">{position.rank ? (position.pointsToNextRank ? t('pointsToNext', { count: position.pointsToNextRank }) : t('youLead')) : t('notRanked')}</span>
          </div>
          <span className="font-display text-[22px] font-bold">{t('pointsCount', { count: position.score })}</span>
        </div>
      )}
    </>
  );
}
