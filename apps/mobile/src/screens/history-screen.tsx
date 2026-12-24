import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { DropHistoryFilter, DropHistoryItem } from '@trivioq/shared-types';
import { useAuth } from '../context/auth-context';
import { useTheme } from '../context/ThemeContext';
import { dropStatus } from '../lib/format';
import { api, queryKeys } from '../api/queries';
import { Check, ChevronDown, ChevronRight, CircleAlert, History, RotateCcw, X, type LucideIcon } from '../components/icons';
import { DropRow } from '../components/drop-row';
import { Button, Card, Chip, ChipRow, EmptyState, IconTile, Skeleton, Text, screenContent } from '../components/ui';
import { MarkdownText } from '../components/markdown-text';

type Choice = DropHistoryItem['question']['choices'][number];

function resolveChoiceText(choices: Choice[], idOrIndex: string | null): string | null {
  if (!idOrIndex || choices.length === 0) return idOrIndex;

  const obj = choices.find((c) => c.id === idOrIndex);
  if (obj) return obj.text;

  // Fallback: if it was saved as an index instead of an ID
  const idx = Number(idOrIndex);
  if (!isNaN(idx) && idx >= 0 && idx < choices.length) {
    return choices[idx].text;
  }
  return idOrIndex;
}

const FILTERS: DropHistoryFilter[] = ['all', 'correct', 'incorrect', 'revealed'];

export default function HistoryScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { userId } = useAuth();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<DropHistoryFilter>('all');
  const [category, setCategory] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  // Categories seen so far, so the chip row stays stable while filtering.
  const [knownCategories, setKnownCategories] = useState<string[]>([]);

  const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } = useInfiniteQuery({
    queryKey: queryKeys.dropHistory(filter, category),
    queryFn: async ({ pageParam }) => {
      const page = await api.dropHistory({ filter, category, cursor: pageParam });
      setKnownCategories((prev) => {
        const next = new Set(prev);
        page.drops.forEach((d) => d.question.categories.forEach((c) => next.add(c.name)));
        return next.size === prev.length ? prev : Array.from(next).sort();
      });
      return page;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: !!userId,
  });

  const drops = data?.pages.flatMap((p) => p.drops) ?? [];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const toggleExpanded = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const renderItem = ({ item }: { item: DropHistoryItem }) => {
    const when = item.answeredAt ? new Date(item.answeredAt).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : t('common.dashPlaceholder');
    const status = dropStatus(item);
    const selectedText = resolveChoiceText(item.question.choices, item.selectedChoiceId);
    const correctText = item.question.choices.find((c) => c.isCorrect)?.text ?? null;
    const isOpen = expanded.has(item.id);
    // Closing a shown answer submits it, so "your answer" would only repeat the correct one.
    const showOwn = selectedText != null && status !== 'revealed';

    return (
      <Card>
        <DropRow drop={item} time={when}>
          <View style={{ gap: 6, marginTop: 6 }}>
            {showOwn && <AnswerLine icon={item.wasCorrect ? Check : X} tone={item.wasCorrect ? 'accent' : 'bad'} label={t('history.yourAnswer')} text={selectedText} />}
            {(!item.wasCorrect || !showOwn) && correctText != null && <AnswerLine icon={Check} tone="accent" label={t('history.correctAnswer')} text={correctText} />}
            {item.usedHint && (
              <Text variant="small" tone="mute">
                {t('history.hintUsed', { count: item.hintCostDeducted })}
              </Text>
            )}
          </View>
        </DropRow>

        {item.question.explanationText ? (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.line, marginBottom: -12 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} accessibilityLabel={t('history.whyAnswer')} onPress={() => toggleExpanded(item.id)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="smallStrong" tone="accent">
                {isOpen ? t('history.hideExplanation') : t('history.whyAnswer')}
              </Text>
              <ChevronDown size={18} color={colors.accent} style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }} />
            </Pressable>
            {isOpen && (
              <View style={{ paddingBottom: 14 }}>
                <MarkdownText color={colors.mute} scale={0.95}>
                  {item.question.explanationText}
                </MarkdownText>
              </View>
            )}
          </View>
        ) : null}
      </Card>
    );
  };

  const header = (
    <View style={{ gap: 14 }}>
      <Card style={{ padding: 0, gap: 0 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('history.reviewMistakes')}. ${t('history.reviewMistakesSub')}`} onPress={() => navigation.navigate('ReviewMistakes')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, opacity: pressed ? 0.6 : 1 })}>
          <IconTile icon={RotateCcw} tone="tileB" size={42} />
          <View style={{ flex: 1 }}>
            <Text variant="strong">{t('history.reviewMistakes')}</Text>
            <Text variant="small" tone="mute">
              {t('history.reviewMistakesSub')}
            </Text>
          </View>
          <ChevronRight size={19} color={colors.mute} />
        </Pressable>
      </Card>
      <ChipRow>
        {FILTERS.map((f) => (
          <Chip key={f} label={t(`history.filter.${f}`)} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </ChipRow>
      {knownCategories.length > 1 && (
        <ChipRow>
          <Chip label={t('history.allCategories')} selected={category === null} onPress={() => setCategory(null)} />
          {knownCategories.map((c) => (
            <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />
          ))}
        </ChipRow>
      )}
    </View>
  );

  const unfiltered = filter === 'all' && !category;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.ground }}
      data={drops}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      contentContainerStyle={[screenContent, { gap: 14 }]}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      onEndReached={() => hasNextPage && !isFetchingNextPage && fetchNextPage()}
      onEndReachedThreshold={0.4}
      ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 16 }} /> : null}
      ListEmptyComponent={
        isLoading ? (
          <View style={{ gap: 14 }}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={150} />
            ))}
          </View>
        ) : error ? (
          <EmptyState icon={CircleAlert} tone="bad" title={t('history.error')}>
            <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
          </EmptyState>
        ) : (
          <EmptyState icon={History} title={unfiltered ? t('history.emptyTitle') : t('history.emptyFilteredTitle')} body={unfiltered ? t('history.empty') : t('history.emptyFiltered')} />
        )
      }
    />
  );
}

function AnswerLine({ icon: Icon, tone, label, text }: { icon: LucideIcon; tone: 'accent' | 'bad'; label: string; text: string }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${text}`} style={{ flexDirection: 'row', gap: 7 }}>
      <Icon size={17} color={colors[tone]} strokeWidth={2.5} style={{ marginTop: 2 }} />
      <Text variant="small" style={{ flex: 1 }}>
        <Text variant="smallStrong" tone={tone}>
          {label}
          {': '}
        </Text>
        {text}
      </Text>
    </View>
  );
}
