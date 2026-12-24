'use client';

import { useMemo, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronDown, RotateCcw } from 'lucide-react';
import type { DropHistoryFilter, DropHistoryItem } from '@trivioq/shared-types';
import { api } from '@/lib/queries';
import { formatClock } from '@/lib/format';
import { MarkdownContent } from '@/components/markdown-content';
import { DropRow } from '@/components/dashboard/drop-row';
import { Button, ButtonLink, EmptyState, H2, Page, PageHeader, Segmented, Skeleton, Tag } from '@/components/ui';

const FILTERS: DropHistoryFilter[] = ['all', 'correct', 'incorrect', 'revealed'];
const LEVEL = { EASY: 'easy', MEDIUM: 'medium', HARD: 'hard' } as const;

function HistoryRow({ drop, locale }: { drop: DropHistoryItem; locale: string }) {
  const t = useTranslations('history');
  const tc = useTranslations('common');
  const { categories, difficultyLevel, explanationText } = drop.question;

  return (
    <details className="group">
      <summary className="flex cursor-pointer items-start gap-3.5 py-4">
        <DropRow drop={drop} time={drop.answeredAt ? formatClock(drop.answeredAt, locale) : tc('dashPlaceholder')} />
        <ChevronDown className="mt-2 h-[18px] w-[18px] shrink-0 text-mute transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="flex flex-col gap-3 pb-5 sm:pl-[50px]">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Tag key={c.name}>{c.name}</Tag>
          ))}
          <Tag>{tc(LEVEL[difficultyLevel])}</Tag>
          {drop.usedHint && <Tag>{t('hintUsed', { count: drop.hintCostDeducted })}</Tag>}
        </div>
        {explanationText && (
          <div className="max-w-[65ch] text-[15px] text-mute">
            <MarkdownContent>{explanationText}</MarkdownContent>
          </div>
        )}
      </div>
    </details>
  );
}

export function HistoryView() {
  const t = useTranslations('history');
  const locale = useLocale();
  const [filter, setFilter] = useState<DropHistoryFilter>('all');
  const [category, setCategory] = useState<string | null>(null);
  const [knownCategories, setKnownCategories] = useState<string[]>([]);

  const { data, isLoading, isError, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['dropHistory', filter, category],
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
  });

  // Newest first, grouped by the viewer's calendar day.
  const days = useMemo(() => {
    const groups: { key: string; label: string; drops: DropHistoryItem[] }[] = [];
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    for (const drop of data?.pages.flatMap((p) => p.drops) ?? []) {
      const date = drop.answeredAt ? new Date(drop.answeredAt) : null;
      const key = date?.toDateString() ?? '';
      let group = groups[groups.length - 1];
      if (!group || group.key !== key) {
        const label = key === today.toDateString() ? t('today') : key === yesterday.toDateString() ? t('yesterday') : (date?.toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' }) ?? '');
        group = { key, label, drops: [] };
        groups.push(group);
      }
      group.drops.push(drop);
    }
    return groups;
  }, [data, locale, t]);

  const unfiltered = filter === 'all' && !category;

  return (
    <Page className="max-w-[956px]">
      <PageHeader
        title={t('title')}
        sub={t('subtitle')}
        right={
          <ButtonLink href="/review" kind="soft" icon={RotateCcw}>
            {t('reviewMistakes')}
          </ButtonLink>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label={t('filterLabel')} value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f, label: t(`filter.${f}`) }))} />
        {knownCategories.length > 1 && (
          <label className="flex items-center gap-2.5 text-[15px] font-semibold">
            {t('categoryLabel')}
            <select value={category ?? ''} onChange={(e) => setCategory(e.target.value || null)} className="h-[46px] max-w-[220px] rounded-control border border-control bg-surface px-3 font-normal text-ink">
              <option value="">{t('allCategories')}</option>
              {knownCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-[360px]" />
      ) : isError ? (
        <EmptyState title={t('error')} />
      ) : days.length === 0 ? (
        <EmptyState title={unfiltered ? t('emptyTitle') : t('emptyFilteredTitle')} body={unfiltered ? t('empty') : t('emptyFiltered')} />
      ) : (
        days.map((day) => (
          <section key={day.key} className="flex flex-col gap-3">
            <H2 className="text-xl">{day.label}</H2>
            <div className="divide-y divide-line rounded-card border border-line bg-surface px-4 sm:px-6">
              {day.drops.map((d) => (
                <HistoryRow key={d.id} drop={d} locale={locale} />
              ))}
            </div>
          </section>
        ))
      )}

      {hasNextPage && (
        <div className="flex justify-center">
          <Button kind="line" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? t('loadingMore') : t('loadMore')}
          </Button>
        </div>
      )}
    </Page>
  );
}
