import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import type { LeaderboardEntry } from '@trivioq/shared-types';
import { api, queryKeys, useMe } from '../api/queries';
import { CircleAlert, Flame, Trophy, Users } from '../components/icons';
import { Avatar, Button, EmptyState, SegmentedControl, Skeleton, Text, screenContent, toneColors, type Tone } from '../components/ui';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme/fonts';
import { radius } from '../theme/radius';

/** Steps of the podium. First place is tallest and gets the brand colour; second and third get the logo tiles. */
const PODIUM: Record<number, { height: number; tone: Tone }> = { 1: { height: 128, tone: 'action' }, 2: { height: 96, tone: 'tileB' }, 3: { height: 74, tone: 'tileC' } };

function PodiumStep({ entry, isCurrentUser }: { entry: LeaderboardEntry; isCurrentUser: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { height, tone } = PODIUM[entry.rank];
  const c = toneColors(tone, colors);
  const name = entry.displayName ?? entry.username;
  return (
    <View accessible accessibilityLabel={`${t('leaderboard.rankA11y', { rank: entry.rank })}, ${name}${isCurrentUser ? t('leaderboard.youSuffix') : ''}, ${t('home.pointsCount', { count: entry.cumulativeScore })}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <Avatar name={name} size={entry.rank === 1 ? 56 : 46} tone={isCurrentUser ? 'action' : 'plain'} />
      <Text variant="smallStrong" numberOfLines={1} center style={{ alignSelf: 'stretch' }}>
        {isCurrentUser ? t('leaderboard.you') : name}
      </Text>
      <Text variant="caption" tone="mute" style={{ marginTop: -4 }}>
        {t('leaderboard.pts', { score: entry.cumulativeScore.toLocaleString() })}
      </Text>
      <View style={{ alignSelf: 'stretch', height, borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: c.bg, alignItems: 'center', paddingTop: 10 }}>
        <Text variant="number" style={{ color: c.fg }}>
          {entry.rank}
        </Text>
      </View>
    </View>
  );
}

type Period = 'weekly' | 'monthly' | 'alltime';
type Scope = 'global' | 'friends';

export default function LeaderboardScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<Period>('weekly');
  const [scope, setScope] = useState<Scope>('global');
  const [refreshing, setRefreshing] = useState(false);
  const { data: me } = useMe();

  const { data, isLoading, error, refetch } = useQuery<LeaderboardEntry[]>({
    queryKey: queryKeys.leaderboard(scope, period),
    queryFn: () => api.leaderboard(scope, period),
    enabled: !!me,
  });

  const { data: myPosition, refetch: refetchMine } = useQuery({
    queryKey: queryKeys.leaderboardMe(scope, period),
    queryFn: () => api.leaderboardMe(scope, period),
    enabled: !!me,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([refetch(), refetchMine()]);
    setRefreshing(false);
  }, [refetch, refetchMine]);

  const entries = data ?? [];
  const top3 = entries.filter((e) => e.rank <= 3);
  const rest = entries.filter((e) => e.rank > 3);
  const meVisible = !!me && entries.some((e) => e.id === me.id);

  const renderItem = ({ item, index }: { item: LeaderboardEntry; index: number }) => {
    const isCurrentUser = item.id === me?.id;
    const name = item.displayName ?? item.username;
    const first = index === 0;
    const last = index === rest.length - 1;
    return (
      <View
        accessible
        accessibilityLabel={`${t('leaderboard.rankA11y', { rank: item.rank })}, ${name}${isCurrentUser ? t('leaderboard.youSuffix') : ''}, ${t('home.pointsCount', { count: item.cumulativeScore })}${item.currentStreak > 0 ? `, ${t('leaderboard.streak', { count: item.currentStreak })}` : ''}`}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 14,
          paddingVertical: 11,
          backgroundColor: isCurrentUser ? colors.accentSoft : colors.surface,
          borderColor: colors.line,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: 1,
          borderBottomWidth: last ? 1 : 0,
          borderTopLeftRadius: first ? radius.card : 0,
          borderTopRightRadius: first ? radius.card : 0,
          borderBottomLeftRadius: last ? radius.card : 0,
          borderBottomRightRadius: last ? radius.card : 0,
        }}
      >
        <Rank value={item.rank} />
        <Avatar name={name} tone={isCurrentUser ? 'action' : 'plain'} size={40} />
        <View style={{ flex: 1 }}>
          <Text variant="strong" numberOfLines={1}>
            {name}
            {isCurrentUser ? t('leaderboard.youSuffix') : ''}
          </Text>
          {item.currentStreak > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Flame size={14} color={colors.hot} />
              <Text variant="caption" tone="mute">
                {t('leaderboard.streak', { count: item.currentStreak })}
              </Text>
            </View>
          )}
        </View>
        <Text variant="strong" style={{ fontVariant: ['tabular-nums'] }}>
          {t('leaderboard.pts', { score: item.cumulativeScore.toLocaleString() })}
        </Text>
      </View>
    );
  };

  const header = (
    <View style={{ gap: 18, marginBottom: rest.length ? 18 : 0 }}>
      <View style={{ gap: 2 }}>
        <Text variant="h1" header>
          {t('leaderboard.title')}
        </Text>
        <Text tone="mute">{scope === 'friends' ? t('leaderboard.friendsSubtitle') : t('leaderboard.subtitle')}</Text>
      </View>
      <View style={{ gap: 8 }}>
        <SegmentedControl
          value={scope}
          onChange={setScope}
          options={[
            { value: 'global', label: t('leaderboard.global') },
            { value: 'friends', label: t('leaderboard.friends') },
          ]}
        />
        <SegmentedControl
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'weekly', label: t('leaderboard.weekly') },
            { value: 'monthly', label: t('leaderboard.monthly') },
            { value: 'alltime', label: t('leaderboard.allTime') },
          ]}
        />
      </View>
      {top3.length > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderBottomWidth: 2, borderBottomColor: colors.line }}>
          {/* Second, first, third, as on a real podium. */}
          {[2, 1, 3].map((rank) => {
            const entry = top3.find((e) => e.rank === rank);
            return entry ? <PodiumStep key={rank} entry={entry} isCurrentUser={entry.id === me?.id} /> : <View key={rank} style={{ flex: 1 }} />;
          })}
        </View>
      )}
    </View>
  );

  const loading = isLoading || !me;

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top }}>
      <FlatList
        data={loading || error ? [] : rest}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[screenContent, { gap: 0 }]}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: 12, marginTop: 18 }}>
              <Skeleton height={190} />
              <Skeleton height={64} />
              <Skeleton height={64} />
            </View>
          ) : error ? (
            <EmptyState icon={CircleAlert} tone="bad" title={t('leaderboard.error')}>
              <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
            </EmptyState>
          ) : top3.length === 0 ? (
            <EmptyState icon={scope === 'friends' ? Users : Trophy} title={scope === 'friends' ? t('leaderboard.friendsEmptyTitle') : t('leaderboard.emptyTitle')} body={scope === 'friends' ? t('leaderboard.friendsEmpty') : t('leaderboard.empty')}>
              {scope === 'friends' ? <Button label={t('leaderboard.addFriends')} onPress={() => navigation.navigate('Friends')} /> : null}
            </EmptyState>
          ) : null
        }
      />

      {/* Pinned "your position" row when you're outside the visible list */}
      {!loading && !error && !meVisible && myPosition && (
        <View accessible accessibilityLabel={myPosition.rank ? `${t('leaderboard.yourPosition')}: ${t('leaderboard.rankA11y', { rank: myPosition.rank })}` : t('leaderboard.notRanked')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: colors.accentSoft, borderTopWidth: 1, borderTopColor: colors.line }}>
          <Rank value={myPosition.rank} />
          <View style={{ flex: 1 }}>
            <Text variant="strong">{t('leaderboard.yourPosition')}</Text>
            <Text variant="small" tone="mute">
              {myPosition.rank ? (myPosition.pointsToNextRank ? t('leaderboard.pointsToNext', { count: myPosition.pointsToNextRank }) : t('leaderboard.youLead')) : t('leaderboard.notRanked')}
            </Text>
          </View>
          <Text variant="strong">{t('leaderboard.pts', { score: myPosition.score.toLocaleString() })}</Text>
        </View>
      )}
    </View>
  );
}

function Rank({ value }: { value: number | null }) {
  return (
    <Text style={{ fontFamily: fonts.displayBold, fontSize: 17, minWidth: 28, textAlign: 'center' }} tone={value ? 'ink' : 'mute'}>
      {value ?? '–'}
    </Text>
  );
}
