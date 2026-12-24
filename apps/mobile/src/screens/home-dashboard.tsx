import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner-native';
import { STREAK_MILESTONES, type DropHistoryItem, type QuestionDropPayload, type TodayProgress } from '@trivioq/shared-types';
import { useAuth } from '../context/auth-context';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme/fonts';
import { radius } from '../theme/radius';
import { NotificationBell } from '../components/notification-bell';
import { ScoreTrendChart } from '../components/score-trend-chart';
import { DayStrip, type StripMark } from '../components/day-strip';
import { DropRow } from '../components/drop-row';
import { PaywallDialog } from '../components/paywall-dialog';
import { CircleAlert, Flame, RotateCcw, SlidersHorizontal, Star, Timer, Zap, type LucideIcon } from '../components/icons';
import { Button, Card, LinkRow, Notice, Screen, SegmentedControl, Skeleton, StackCard, Tag, Text, TextLink } from '../components/ui';
import { api, queryKeys, useMe, useToday } from '../api/queries';
import { daysLeftInWeek, dropStatus, formatClock, formatCountdown, formatUntil, utcDayStart, windowBounds } from '../lib/format';
import apiClient from '../api/client';

const secondsUntil = (time: number) => Math.max(0, Math.floor((time - Date.now()) / 1000));

function StatChip({ icon: Icon, value, label, tone }: { icon: LucideIcon; value: number; label: string; tone: 'hot' | 'accent' }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`${value.toLocaleString()} ${label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 42, paddingHorizontal: 13, borderRadius: radius.control, backgroundColor: tone === 'hot' ? colors.hotSoft : colors.accentSoft }}>
      <Icon size={18} color={colors[tone]} />
      <Text tone={tone} style={{ fontFamily: fonts.displayBold, fontSize: 18 }}>
        {value.toLocaleString()}
      </Text>
      <Text variant="small" tone={tone} style={{ fontFamily: fonts.medium }}>
        {label}
      </Text>
    </View>
  );
}

/** The live drop. Opening it is the main thing to do on this screen, so the whole card leads to one button. */
function LiveDropCard({ drop, onOpen, onExpire, children }: { drop: QuestionDropPayload; onOpen: () => void; onExpire: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // Once the question is revealed, its own shorter timer counts.
  const deadline = drop.answerDeadline ?? drop.expiresAt;
  const [timeLeft, setTimeLeft] = useState(() => secondsUntil(deadline));

  useEffect(() => {
    const tick = () => {
      const left = secondsUntil(deadline);
      setTimeLeft(left);
      if (left === 0) {
        clearInterval(id);
        onExpire();
      }
    };
    const id = setInterval(tick, 1000);
    tick();
    return () => clearInterval(id);
  }, [deadline]);

  const expired = timeLeft === 0;
  const clock = formatCountdown(timeLeft);

  return (
    <StackCard>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Tag label={drop.category} />
          <Tag label={t(`common.${drop.difficulty}`)} />
          <Tag label={t('drop.worth', { count: drop.pointsValue })} />
        </View>
        {!expired && (
          <View accessible accessibilityRole="timer" accessibilityLabel={t('drop.timeLeftA11y', { time: clock })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Timer size={20} color={colors.hot} />
            <Text tone="hot" style={{ fontFamily: fonts.displayBold, fontSize: 23, lineHeight: 28, fontVariant: ['tabular-nums'] }}>
              {clock}
            </Text>
          </View>
        )}
      </View>
      <View style={{ gap: 6 }}>
        <Text variant="h1" header style={{ fontSize: 25, lineHeight: 30 }}>
          {expired ? t('home.expiredTitle') : drop.answerDeadline ? t('home.openTitle') : t('home.liveTitle')}
        </Text>
        <Text tone="mute">{expired ? t('home.expiredBody') : drop.answerDeadline ? t('home.openBody') : t('home.liveBody')}</Text>
      </View>
      {expired ? children : <Button icon={Zap} label={drop.answerDeadline ? t('home.continueDrop') : t('home.openDrop')} onPress={onOpen} />}
    </StackCard>
  );
}

function WindowCard({ today, answered, live }: { today: TodayProgress; answered: DropHistoryItem[]; live: boolean }) {
  const { t } = useTranslation();
  const now = Date.now();
  const [start, end] = windowBounds(today, now);
  const at = (time: number) => (time - start) / (end - start);
  const next = today.nextDropAt ? new Date(today.nextDropAt).getTime() : null;

  const kinds = { correct: 'correct', incorrect: 'wrong', revealed: 'shown', unanswered: 'shown' } as const;
  const marks: StripMark[] = answered.map((d) => ({ at: at(new Date(d.answeredAt!).getTime()), kind: kinds[dropStatus(d)], label: formatClock(d.answeredAt!) }));
  if (live) marks.push({ at: at(now), kind: 'live', label: t('home.liveNow') });
  if (next && next > now && next <= end) marks.push({ at: at(next), kind: 'next', label: t('home.nextDropAt', { when: formatUntil(next, t) }) });

  const title = t('home.windowTitle', { start: formatClock(start), end: formatClock(end) });
  const count = t('home.todayAnswered', { answered: today.answeredToday, received: Math.max(today.receivedToday, today.answeredToday) });
  const upcoming = next ? t('home.nextDropAt', { when: formatUntil(next, t) }) : t('home.noMoreDropsToday');

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Text variant="h3" header>
          {title}
        </Text>
        <Text variant="small" tone="mute">
          {count}
        </Text>
      </View>
      <DayStrip marks={marks} progress={at(now)} endLabel={formatClock(end)} summary={`${title}. ${count}. ${live ? `${t('home.liveNow')}. ` : ''}${upcoming}`} />
      {!next && !live && (
        <Text variant="small" tone="mute">
          {t('home.noMoreDropsToday')}
        </Text>
      )}
    </Card>
  );
}

function MilestoneCard({ streak }: { streak: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const next = STREAK_MILESTONES.find((m) => m > streak);
  return (
    <Card>
      <Text variant="h3" header>
        {next ? t('home.nextMilestone', { count: next }) : t('home.allMilestones')}
      </Text>
      {next && (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={t('home.milestoneProgress', { count: streak, target: next })} accessibilityValue={{ min: 0, max: next, now: streak }} style={{ flexDirection: 'row', gap: 4 }}>
          {next <= 14 ? (
            Array.from({ length: next }, (_, i) => <View key={i} style={{ flex: 1, height: 22, borderRadius: 5, backgroundColor: i < streak ? colors.tileB : colors.sunk }} />)
          ) : (
            <View style={{ flex: 1, height: 22, borderRadius: 5, backgroundColor: colors.sunk, overflow: 'hidden' }}>
              <View style={{ width: `${(streak / next) * 100}%`, height: '100%', backgroundColor: colors.tileB }} />
            </View>
          )}
        </View>
      )}
      <Text variant="small" tone="mute">
        {streak > 0 ? t('home.streakRule', { count: streak }) : t('home.streakRuleZero')}
      </Text>
    </Card>
  );
}

export default function HomeDashboard({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const [isPaywallVisible, setIsPaywallVisible] = useState(false);
  const [trendMode, setTrendMode] = useState<'weekly' | 'monthly'>('weekly');
  const [refreshing, setRefreshing] = useState(false);
  const [expiredDropId, setExpiredDropId] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => <NotificationBell navigation={navigation} />,
    });
  }, [navigation]);

  const onDemandMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post('/v1/drops/on-demand');
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.activeDrop });
      queryClient.invalidateQueries({ queryKey: queryKeys.today });
      navigation.navigate('DropActive');
    },
    onError: (err: any) => {
      if (err.response?.data?.code === 'UPGRADE_REQUIRED') {
        setIsPaywallVisible(true);
      } else {
        console.error('Failed to request drop:', err.response?.data || err.message);
        toast.error(err.response?.data?.error || t('home.requestFailed'));
      }
    },
  });

  const { data: profile, isLoading: profileLoading, error: profileError, refetch: refetchProfile } = useMe();
  const { data: today, refetch: refetchToday } = useToday();

  const {
    data: activeDrop,
    isLoading: dropLoading,
    refetch: refetchDrop,
  } = useQuery<QuestionDropPayload | null>({
    queryKey: [...queryKeys.activeDrop, userId],
    queryFn: async () => {
      try {
        const response = await apiClient.get('/v1/drops/active');
        return response.status === 204 || !response.data || Object.keys(response.data).length === 0 ? null : (response.data as QuestionDropPayload);
      } catch (error: any) {
        if (error.response?.status === 404) return null;
        throw error;
      }
    },
    refetchInterval: 30000,
  });

  const { data: weekly = [], refetch: refetchWeekly } = useQuery({ queryKey: queryKeys.scoreHistory('weekly'), queryFn: () => api.scoreHistory('weekly'), enabled: !!userId });
  const { data: monthly = [], refetch: refetchMonthly } = useQuery({ queryKey: queryKeys.scoreHistory('monthly'), queryFn: () => api.scoreHistory('monthly'), enabled: !!userId });
  const { data: weekRank, refetch: refetchWeekRank } = useQuery({ queryKey: queryKeys.leaderboardMe('global', 'weekly'), queryFn: () => api.leaderboardMe('global', 'weekly'), enabled: !!userId });
  // Under the 'dropHistory' prefix, so answering a drop refreshes it.
  const { data: recent, refetch: refetchRecent } = useQuery({ queryKey: ['dropHistory', 'recent'], queryFn: () => api.dropHistory({ filter: 'all', category: null, limit: 50 }), enabled: !!userId, staleTime: 30_000 });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([refetchProfile(), refetchToday(), refetchDrop(), refetchWeekly(), refetchMonthly(), refetchWeekRank(), refetchRecent()]);
    setRefreshing(false);
  }, [refetchProfile, refetchToday, refetchDrop, refetchWeekly, refetchMonthly, refetchWeekRank, refetchRecent]);

  const name = profile?.displayName || profile?.username;
  const streak = profile?.currentStreak ?? 0;
  const answeredCount = profile?.questionsAnswered ?? 0;
  const accuracy = profile && answeredCount > 0 ? `${Math.round((profile.correctAnswers / answeredCount) * 100)}%` : t('common.dashPlaceholder');

  const drops = recent?.drops ?? [];
  const answeredToday = drops.filter((d) => d.answeredAt && new Date(d.answeredAt).getTime() >= utcDayStart());
  // Nothing answered today: show the latest questions instead of an empty list.
  const listed = (answeredToday.length ? answeredToday : drops.filter((d) => d.answeredAt)).slice(0, 5);
  const windowEnd = today ? windowBounds(today, Date.now())[1] : 0;
  const isLive = !!activeDrop && activeDrop.dropId !== expiredDropId;

  const requestButton = <Button kind="line" icon={Zap} label={onDemandMutation.isPending ? t('home.requesting') : t('home.requestNext')} busy={onDemandMutation.isPending} onPress={() => onDemandMutation.mutate()} />;

  return (
    <>
      <Screen onRefresh={onRefresh} refreshing={refreshing} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Text variant="h1" header>
              {name ? t('home.greeting', { name }) : t('home.title')}
            </Text>
            <Text tone="mute">{t('home.subtitle')}</Text>
          </View>
          {profileLoading ? (
            <Skeleton height={42} width="70%" rounded={radius.control} />
          ) : profileError ? (
            <Notice icon={CircleAlert} tone="bad">
              <Text variant="smallStrong" tone="bad">
                {t('home.failedMetrics')}
              </Text>
              <TextLink chevron={false} label={t('common.retry')} onPress={() => refetchProfile()} />
            </Notice>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <StatChip icon={Flame} tone="hot" value={streak} label={t('home.inARow')} />
              <StatChip icon={Star} tone="accent" value={profile?.cumulativeScore ?? 0} label={t('home.points')} />
            </View>
          )}
        </View>

        {today?.streakAtRisk && (
          <Notice icon={Flame} tone="hot" accessibilityRole="alert">
            <Text variant="strong" tone="hot">
              {t('home.streakAtRiskTitle', { count: today.currentStreak })}
            </Text>
            <Text variant="small" tone="hot">
              {windowEnd > Date.now() ? t('home.streakAtRiskBody', { until: formatUntil(windowEnd, t) }) : t('home.streakAtRiskBodyLate')}
            </Text>
          </Notice>
        )}

        {dropLoading ? (
          <Skeleton height={230} />
        ) : activeDrop ? (
          <LiveDropCard key={activeDrop.dropId} drop={activeDrop} onOpen={() => navigation.navigate('DropActive')} onExpire={() => setExpiredDropId(activeDrop.dropId)}>
            {requestButton}
          </LiveDropCard>
        ) : (
          <StackCard>
            <View style={{ gap: 6 }}>
              <Text variant="h1" header style={{ fontSize: 25, lineHeight: 30 }}>
                {t('home.noDropTitle')}
              </Text>
              <Text tone="mute">
                {today?.nextDropAt ? `${t('home.nextDropAt', { when: formatUntil(today.nextDropAt, t) })}. ` : ''}
                {t('home.noDropSub')}
              </Text>
            </View>
            {requestButton}
          </StackCard>
        )}

        {today && <WindowCard today={today} answered={answeredToday} live={isLive} />}

        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text variant="h3" header>
              {t('home.weeklyScore')}
            </Text>
            <Text variant="small" tone="mute">
              {t('home.daysLeft', { count: daysLeftInWeek() })}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}>
            <Text variant="number">{weekRank?.rank ? `#${weekRank.rank}` : t('common.dashPlaceholder')}</Text>
            <Text variant="strong">{t('home.pointsCount', { count: weekRank?.score ?? 0 })}</Text>
          </View>
          <Text variant="small" tone="mute">
            {!weekRank?.rank ? t('home.noRankYet') : weekRank.pointsToNextRank ? t('home.pointsToNext', { count: weekRank.pointsToNextRank }) : t('leaderboard.youLead')}
          </Text>
          <TextLink label={t('home.seeLeaderboard')} onPress={() => navigation.navigate('Leaderboard')} style={{ marginBottom: -10 }} />
        </Card>

        <MilestoneCard streak={streak} />

        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="h2" header style={{ flexShrink: 1 }}>
              {answeredToday.length || !listed.length ? t('home.answeredToday') : t('home.latestAnswers')}
            </Text>
            <TextLink label={t('home.fullHistory')} onPress={() => navigation.navigate('History', { screen: 'HistoryHome' })} style={{ marginRight: -4 }} />
          </View>
          {listed.length === 0 ? <Text tone="mute">{t('home.noDropsYet')}</Text> : listed.map((d) => <DropRow key={d.id} drop={d} time={answeredToday.length ? formatClock(d.answeredAt!) : new Date(d.answeredAt!).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric' })} />)}
        </Card>

        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
            <Text variant="number">{accuracy}</Text>
            <Text variant="small" tone="mute" style={{ flex: 1 }}>
              {answeredCount ? t('home.accuracyOf', { correct: profile!.correctAnswers.toLocaleString(), answered: answeredCount.toLocaleString() }) : t('home.noAnswersYet')}
            </Text>
          </View>
          <Text variant="h3" header>
            {t('home.scoreTrend')}
          </Text>
          <SegmentedControl
            value={trendMode}
            onChange={setTrendMode}
            options={[
              { value: 'weekly', label: t('scoreHistory.weekly') },
              { value: 'monthly', label: t('scoreHistory.monthly') },
            ]}
          />
          <ScoreTrendChart data={trendMode === 'weekly' ? weekly : monthly} mode={trendMode} />
        </Card>

        <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
          <LinkRow first icon={RotateCcw} label={t('home.reviewMistakes')} onPress={() => navigation.navigate('History', { screen: 'ReviewMistakes', initial: false })} />
          <LinkRow icon={SlidersHorizontal} label={t('home.editPreferences')} onPress={() => navigation.navigate('Profile', { screen: 'Preferences', initial: false })} />
        </Card>
      </Screen>

      <PaywallDialog visible={isPaywallVisible} onClose={() => setIsPaywallVisible(false)} onSeePlan={() => navigation.navigate('Profile', { screen: 'Subscription', initial: false })} />
    </>
  );
}
