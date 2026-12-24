'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Flame, Star } from 'lucide-react';
import { STREAK_MILESTONES, type DropHistoryItem, type TodayProgress } from '@trivioq/shared-types';
import { useUserProfile } from '@/hooks/use-user-profile';
import { api, formatUntil, useLeaderboardPosition, useToday } from '@/lib/queries';
import { formatClock, nextWeekReset, utcDayStart } from '@/lib/format';
import { Card, H2, Page, PageHeader, Skeleton, cx, textLinkClass } from '../ui';
import ActiveDropCard from './active-drop-card';
import { DayStrip, type StripMark } from './day-strip';
import { DropRow, dropStatus } from './drop-row';

const DAY = 86_400_000;

/** The window as timestamps. The API projects both ends onto today, so an overnight window needs unrolling. */
function windowBounds(today: TodayProgress, now: number): [number, number] {
  const start = new Date(today.windowStart).getTime();
  const end = new Date(today.windowEnd).getTime();
  if (end > start) return [start, end];
  return now < end ? [start - DAY, end] : [start, end + DAY];
}

export function StreakAndPoints({ streak, points }: { streak: number; points: number }) {
  const t = useTranslations('dashboard');
  const chip = 'inline-flex min-h-11 items-center gap-2 rounded-control px-3.5 font-display text-[17px] font-bold';
  return (
    <div className="flex flex-wrap gap-2">
      <span className={cx(chip, 'bg-hot-soft text-hot')}>
        <Flame className="h-[18px] w-[18px]" aria-hidden="true" />
        {streak.toLocaleString()} <span className="font-sans text-sm font-medium">{t('inARow')}</span>
      </span>
      <span className={cx(chip, 'bg-accent-soft text-accent')}>
        <Star className="h-[18px] w-[18px]" aria-hidden="true" />
        {points.toLocaleString()} <span className="font-sans text-sm font-medium">{t('points')}</span>
      </span>
    </div>
  );
}

function WindowCard({ today, answered }: { today: TodayProgress; answered: DropHistoryItem[] }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  // Written by ActiveDropCard; this only listens.
  const { data: live } = useQuery<{ dropId: string } | null>({ queryKey: ['activeDrop'], queryFn: () => null, enabled: false });

  const now = Date.now();
  const [start, end] = windowBounds(today, now);
  const at = (time: number) => (time - start) / (end - start);
  const total = Math.max(today.receivedToday, today.answeredToday);
  const next = today.nextDropAt ? new Date(today.nextDropAt).getTime() : null;

  const kinds = { correct: 'correct', incorrect: 'wrong', revealed: 'shown' } as const;
  const marks: StripMark[] = answered.map((d) => ({ at: at(new Date(d.answeredAt!).getTime()), kind: kinds[dropStatus(d)], label: formatClock(d.answeredAt!, locale) }));
  if (live) marks.push({ at: at(now), kind: 'live', label: t('liveNow') });
  if (next && next > now && next <= end) marks.push({ at: at(next), kind: 'next', label: t('nextDropAt', { when: formatUntil(today.nextDropAt!, t) }) });

  const range = { start: formatClock(start, locale), end: formatClock(end, locale) };
  const count = t('todayAnswered', { answered: today.answeredToday, received: total });

  return (
    <Card className="flex flex-col gap-[18px]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <H2 className="text-[19px]">{t('windowTitle', range)}</H2>
        <span className="text-[15px] text-mute">{count}</span>
      </div>
      <DayStrip marks={marks} progress={at(now)} endLabel={range.end} summary={`${t('windowTitle', range)}. ${count}. ${live ? `${t('liveNow')}. ` : ''}${next ? t('nextDropAt', { when: formatUntil(today.nextDropAt!, t) }) : t('noMoreDropsToday')}`} />
      {!next && !live && <p className="text-[15px] text-mute">{t('noMoreDropsToday')}</p>}
    </Card>
  );
}

function WeekCard() {
  const t = useTranslations('dashboard');
  const { data: position } = useLeaderboardPosition('global', 'weekly');
  const daysLeft = Math.ceil((nextWeekReset().getTime() - Date.now()) / DAY);

  return (
    <Card className="flex flex-col gap-2 !p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{t('thisWeek')}</h2>
        <span className="text-sm text-mute">{t('daysLeft', { count: daysLeft })}</span>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="font-display text-[40px] font-bold leading-none">{position?.rank ? t('ordinal', { rank: position.rank }) : '–'}</span>
        <span className="font-semibold">{t('pointsCount', { count: position?.score ?? 0 })}</span>
      </div>
      <p className="text-[15px] text-mute">{!position?.rank ? t('noRankYet') : position.pointsToNextRank ? t('pointsToNext', { count: position.pointsToNextRank }) : t('leading')}</p>
      <Link href="/leaderboard" className={cx(textLinkClass, 'inline-flex min-h-11 items-center gap-1 self-start text-[15px]')}>
        {t('seeLeaderboard')}
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Card>
  );
}

function MilestoneCard({ streak }: { streak: number }) {
  const t = useTranslations('dashboard');
  const next = STREAK_MILESTONES.find((m) => m > streak);

  return (
    <Card className="flex flex-col gap-3 !p-5">
      <h2 className="text-[15px] font-semibold">{next ? t('nextMilestone', { count: next }) : t('allMilestones')}</h2>
      {next && (
        <div role="img" aria-label={t('milestoneProgress', { count: streak, target: next })} className="flex gap-1">
          {next <= 14 ? (
            Array.from({ length: next }, (_, i) => <span key={i} className={cx('h-[22px] flex-1 rounded', i < streak ? 'bg-tile-b' : 'bg-sunk')} />)
          ) : (
            <span className="h-[22px] flex-1 overflow-hidden rounded bg-sunk">
              <span className="block h-full bg-tile-b" style={{ width: `${(streak / next) * 100}%` }} />
            </span>
          )}
        </div>
      )}
      <p className="text-[15px] text-mute">{t('streakRule', { count: streak })}</p>
    </Card>
  );
}

function AccuracyCard({ answered, correct }: { answered: number; correct: number }) {
  const t = useTranslations('dashboard');
  return (
    <Card className="flex flex-col gap-2 !p-5">
      <h2 className="text-[15px] font-semibold">{t('accuracy')}</h2>
      <div className="flex items-baseline gap-2.5">
        <span className="font-display text-[32px] font-bold leading-none">{answered ? `${Math.round((correct / answered) * 100)}%` : '–'}</span>
        <span className="text-[15px] text-mute">{answered ? t('accuracyOf', { correct, answered }) : t('noAnswersYet')}</span>
      </div>
    </Card>
  );
}

export function TodayView({ name }: { name: string | null }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const { data: profile } = useUserProfile();
  const { data: today, isLoading } = useToday();
  const { data: recent } = useQuery({ queryKey: ['recentDrops'], queryFn: () => api.dropHistory({ filter: 'all', category: null, limit: 50 }), staleTime: 30_000 });

  const dayStart = utcDayStart();
  const answered = (recent?.drops ?? []).filter((d) => d.answeredAt && new Date(d.answeredAt).getTime() >= dayStart);
  // Nothing answered today: show the latest questions instead of an empty list.
  const listed = (answered.length ? answered : (recent?.drops ?? [])).slice(0, 5);
  const streak = profile?.currentStreak ?? 0;
  const windowOpen = today ? windowBounds(today, Date.now())[1] > Date.now() : false;

  return (
    <Page>
      <PageHeader title={name ? t('greeting', { name }) : t('title')} sub={t('subtitle')} right={profile && <StreakAndPoints streak={streak} points={profile.cumulativeScore} />} />

      {today?.streakAtRisk && (
        <div role="status" className="flex items-center gap-3.5 rounded-card bg-hot-soft px-5 py-4 text-hot">
          <Flame className="h-6 w-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t('streakAtRiskTitle', { count: today.currentStreak })}</p>
            <p className="text-[15px]">{windowOpen ? t('streakAtRiskBody', { until: formatUntil(new Date(windowBounds(today, Date.now())[1]).toISOString(), t) }) : t('streakAtRiskBodyLate')}</p>
          </div>
        </div>
      )}

      {isLoading ? <Skeleton className="h-[154px]" /> : today && <WindowCard today={today} answered={answered} />}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_296px]">
        <ActiveDropCard />
        <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1 xl:pt-[30px]">
          <WeekCard />
          <MilestoneCard streak={streak} />
          <AccuracyCard answered={profile?.questionsAnswered ?? 0} correct={profile?.correctAnswers ?? 0} />
        </div>
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <H2>{answered.length || !listed.length ? t('answeredToday') : t('latestAnswers')}</H2>
          <Link href="/history" className={cx(textLinkClass, 'inline-flex min-h-11 items-center gap-1 text-[15px]')}>
            {t('fullHistory')}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {recent && listed.length === 0 ? (
          <p className="py-6 text-mute">{t('noDropsYet')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {listed.map((d) => (
              <li key={d.id} className="flex items-start gap-3.5 py-4 last:pb-0">
                <DropRow drop={d} time={answered.length ? formatClock(d.answeredAt!, locale) : new Date(d.answeredAt!).toLocaleDateString(locale, { month: 'short', day: 'numeric' })} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
}
