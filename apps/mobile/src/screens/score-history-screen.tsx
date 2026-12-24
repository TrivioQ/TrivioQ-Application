import React, { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/auth-context';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import apiClient from '../api/client';
import { ScoreTrendChart } from '../components/score-trend-chart';
import { ChartColumn, CircleAlert } from '../components/icons';
import { Button, Card, EmptyState, Screen, SegmentedControl, SkeletonList, Tag, Text, screenContent } from '../components/ui';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ScorePeriod {
  id: string;
  periodType: string;
  periodStart: string;
  periodEnd: string | null;
  baseScore: number;
  bonusScore: number;
  totalScore: number;
  rank: number | null;
}

type TabKey = 'weekly' | 'monthly';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatPeriodLabel(period: ScorePeriod, locale: string): string {
  const start = new Date(period.periodStart);
  if (period.periodType === 'WEEKLY') {
    const end = period.periodEnd ? new Date(period.periodEnd) : null;
    const s = start.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
    const e = end ? end.toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
    return `${s} – ${e}`;
  }
  return start.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}

// ─── Period Row ───────────────────────────────────────────────────────────────

/** One week or month. Three facts per row fit a phone better than the web's five-column table. */
function PeriodRow({ item, locale, first, last }: { item: ScorePeriod; locale: string; first: boolean; last: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const detail = item.bonusScore > 0 ? t('scoreHistory.baseAndBonus', { base: item.baseScore.toLocaleString(), bonus: item.bonusScore.toLocaleString() }) : t('scoreHistory.baseOnly', { base: item.baseScore.toLocaleString() });
  const corner = (on: boolean) => (on ? radius.card : 0);
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderBottomWidth: last ? 1 : 0, borderTopLeftRadius: corner(first), borderTopRightRadius: corner(first), borderBottomLeftRadius: corner(last), borderBottomRightRadius: corner(last) }}>
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="smallStrong">{formatPeriodLabel(item, locale)}</Text>
        <Text variant="caption" tone="mute">
          {detail}
        </Text>
      </View>
      {item.rank ? <Tag label={t('scoreHistory.rank', { rank: item.rank })} tone={item.rank === 1 ? 'action' : item.rank === 2 ? 'tileB' : item.rank === 3 ? 'tileC' : 'plain'} /> : null}
      <Text variant="h3" style={{ minWidth: 58, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
        {item.totalScore.toLocaleString()}
      </Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ScoreHistoryScreen() {
  const { t, i18n } = useTranslation();
  const { userId } = useAuth();
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('weekly');

  const [refreshing, setRefreshing] = useState(false);
  const { data, isLoading, error, refetch } = useQuery<{ weekly: ScorePeriod[]; monthly: ScorePeriod[] }>({
    queryKey: ['scoreHistory', userId],
    queryFn: async () => {
      const [weeklyRes, monthlyRes] = await Promise.all([apiClient.get('/v1/users/me/score-history?period=weekly'), apiClient.get('/v1/users/me/score-history?period=monthly')]);
      return {
        weekly: weeklyRes.data.history ?? [],
        monthly: monthlyRes.data.history ?? [],
      };
    },
    enabled: !!userId,
  });

  if (isLoading) return <SkeletonList count={4} itemHeight={140} />;

  if (error) {
    return (
      <Screen>
        <EmptyState icon={CircleAlert} tone="bad" title={t('scoreHistory.error')}>
          <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
        </EmptyState>
      </Screen>
    );
  }

  const rows = activeTab === 'weekly' ? (data?.weekly ?? []) : (data?.monthly ?? []);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.ground }}
      contentContainerStyle={[screenContent, { gap: 0 }]}
      data={rows}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await refetch();
            setRefreshing(false);
          }}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
      ListHeaderComponent={
        <View style={{ gap: 14, marginBottom: 14 }}>
          <SegmentedControl
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'weekly', label: t('scoreHistory.weekly') },
              { value: 'monthly', label: t('scoreHistory.monthly') },
            ]}
          />
          {rows.length > 0 && (
            <Card>
              <ScoreTrendChart data={rows} mode={activeTab} />
            </Card>
          )}
        </View>
      }
      renderItem={({ item, index }) => <PeriodRow item={item} locale={i18n.language} first={index === 0} last={index === rows.length - 1} />}
      ListEmptyComponent={<EmptyState icon={ChartColumn} title={t('scoreHistory.noDataTitle')} body={t('scoreHistory.noDataYet')} />}
      ListFooterComponent={
        <View style={{ gap: 14, marginTop: 14 }}>
          {rows.length > 0 && (
            <Text variant="caption" tone="mute">
              {t('scoreHistory.historyNote')}
            </Text>
          )}
          <Card>
            <Text variant="h3" header>
              {t('scoreHistory.pointsTitle')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['easy', 'medium', 'hard'] as const).map((level, i) => (
                <View key={level} accessible accessibilityLabel={`${t(`common.${level}`)}: ${t('drop.worth', { count: (i + 1) * 10 })}`} style={{ flex: 1, backgroundColor: colors.sunk, borderRadius: radius.option, padding: 12 }}>
                  <Text variant="h2">{(i + 1) * 10}</Text>
                  <Text variant="small" tone="mute">
                    {t(`common.${level}`)}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
          <Card>
            <Text variant="h3" header>
              {t('scoreHistory.bonusPointsTitle')}
            </Text>
            {(['weekly', 'monthly'] as const).map((p) => (
              <View key={p} style={{ gap: 1 }}>
                <Text variant="smallStrong">{t(`scoreHistory.${p}`)}</Text>
                <Text variant="small" tone="mute">
                  {t(`scoreHistory.${p}BonusDesc`)} {t(`scoreHistory.${p}BonusNote`)}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      }
    />
  );
}
