'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { Check, Clapperboard, FlaskConical, Globe, Search, Shirt, Volleyball, WandSparkles, type LucideIcon } from 'lucide-react';
import { CATEGORY_BUNDLES, MIN_CATEGORIES, categoriesInBundle, pickBalancedCategories, type CategoryBundle } from '@trivioq/shared-types';
import { makeAPICallV1 } from '@/lib/api';
import { Button, Skeleton, cx, inputClass } from './ui';

export interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

const BUNDLE_ICON: Record<CategoryBundle['id'], LucideIcon> = {
  science: FlaskConical,
  popCulture: Clapperboard,
  historyGeo: Globe,
  sports: Volleyball,
  lifestyle: Shirt,
};

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => makeAPICallV1<{ categories: CategoryOption[] }>('categories/list'),
    staleTime: 60_000 * 60,
  });
}

function Chip({ on, icon: Icon, children, onClick }: { on: boolean; icon?: LucideIcon; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cx('inline-flex min-h-11 items-center gap-2 rounded-control border px-3.5 text-left text-[15px] transition-colors', on ? 'border-action bg-action font-semibold text-action-fg' : 'border-control bg-surface font-medium text-ink hover:bg-sunk')}>
      {on ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Pick categories by name. The selection lives in the parent. `preview` limits how many show at first. */
export function CategoryPicker({ selected, onChange, preview }: { selected: string[]; onChange: (names: string[]) => void; preview?: number }) {
  const t = useTranslations('common.categoryPicker');
  const { data, isLoading, isError, refetch } = useCategories();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(!preview);

  const options = useMemo(() => data?.categories ?? [], [data]);
  const picked = useMemo(() => new Set(selected), [selected]);
  const bundles = useMemo(() => CATEGORY_BUNDLES.map((b) => ({ id: b.id, names: categoriesInBundle(b, options) })).filter((b) => b.names.length > 0), [options]);

  if (isLoading) return <Skeleton className="h-64" />;
  if (isError || !data)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        <p className="text-bad">{t('loadFailed')}</p>
        <Button kind="line" onClick={() => refetch()}>
          {t('retry')}
        </Button>
      </div>
    );

  const q = query.trim().toLowerCase();
  const matching = q ? options.filter((c) => c.name.toLowerCase().includes(q)) : options;
  const visible = q || expanded ? matching : matching.slice(0, preview);
  const allPicked = options.length > 0 && picked.size >= options.length;

  const toggle = (names: string[], on: boolean) => {
    const next = new Set(picked);
    names.forEach((n) => (on ? next.delete(n) : next.add(n)));
    onChange(Array.from(next));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className={cx('font-display text-lg font-semibold', picked.size >= MIN_CATEGORIES ? 'text-accent' : 'text-hot')}>
          {t('selectedOf', { count: picked.size, total: options.length })}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button kind="soft" icon={WandSparkles} className="!min-h-11" onClick={() => onChange(pickBalancedCategories(options, MIN_CATEGORIES))}>
            {t('pickForMe')}
          </Button>
          <Button kind="line" className="!min-h-11" onClick={() => onChange(allPicked ? [] : options.map((c) => c.name))}>
            {allPicked ? t('clearAll') : t('selectAll')}
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-mute" aria-hidden="true" />
        <input type="search" aria-label={t('searchPlaceholder')} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchPlaceholder')} className={`${inputClass} !pl-11`} />
      </div>

      {!q && bundles.length > 0 && (
        <div role="group" aria-label={t('bundles')} className="flex flex-col gap-2 rounded-option bg-sunk p-3.5">
          <p className="text-sm font-semibold">{t('bundles')}</p>
          <div className="flex flex-wrap gap-2">
            {bundles.map((b) => {
              const on = b.names.every((n) => picked.has(n));
              return (
                <Chip key={b.id} on={on} icon={BUNDLE_ICON[b.id]} onClick={() => toggle(b.names, on)}>
                  {t(`bundle.${b.id}`)} ({b.names.length})
                </Chip>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {visible.map((c) => {
          const on = picked.has(c.name);
          return (
            <Chip key={c.id} on={on} onClick={() => toggle([c.name], on)}>
              {c.name}
            </Chip>
          );
        })}
      </div>
      {visible.length === 0 && <p className="text-mute">{t('noMatch')}</p>}
      {preview && !q && options.length > preview && (
        <Button kind="line" className="self-start" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          {expanded ? t('showFewer') : t('showAll', { count: options.length })}
        </Button>
      )}
    </div>
  );
}
