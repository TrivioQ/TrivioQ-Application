'use client';

import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useTranslations, useLocale } from 'next-intl';
import { cssColor } from '@/lib/theme-tokens';

export interface ScorePeriod {
  id: string;
  periodStart: string;
  totalScore: number;
  bonusScore: number;
  baseScore: number;
  rank: number | null;
}

export type ScoreMode = 'weekly' | 'monthly';

/** Period starts are UTC midnights, so format them in UTC to keep the right day. */
export function formatPeriod(iso: string, mode: ScoreMode, locale: string, long = false) {
  const options: Intl.DateTimeFormatOptions = mode === 'monthly' ? { month: long ? 'long' : 'short', year: long ? 'numeric' : '2-digit' } : { month: 'short', day: 'numeric' };
  return new Date(iso).toLocaleDateString(locale, { ...options, timeZone: 'UTC' });
}

function ChartTooltip({ active, payload, label, mode, locale }: any) {
  const t = useTranslations('scoreHistory');
  if (!active || !payload?.length) return null;
  const row: ScorePeriod = payload[0].payload;
  return (
    <div className="rounded-option border border-control bg-surface px-3.5 py-2.5 text-sm text-ink">
      <p className="font-semibold">{formatPeriod(label, mode, locale, true)}</p>
      <p>{t('chartBase', { count: row.baseScore })}</p>
      {row.bonusScore > 0 && <p>{t('chartBonus', { count: row.bonusScore })}</p>}
      <p className="font-semibold">{t('chartTotal', { count: row.totalScore })}</p>
    </div>
  );
}

/** Drop points with any top 10 bonus stacked on top, oldest to newest. */
export function ScoreTrendChart({ data, mode }: { data: ScorePeriod[]; mode: ScoreMode }) {
  const locale = useLocale();
  const sorted = [...data].sort((a, b) => new Date(a.periodStart).getTime() - new Date(b.periodStart).getTime());
  const tick = { fontSize: 13, fill: cssColor('mute') };

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={sorted} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke={cssColor('line')} />
        <XAxis dataKey="periodStart" tick={tick} tickLine={false} axisLine={{ stroke: cssColor('control') }} tickFormatter={(v) => formatPeriod(v, mode, locale)} interval="preserveStartEnd" minTickGap={12} />
        <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={48} tickFormatter={(v) => v.toLocaleString(locale)} />
        <Tooltip content={<ChartTooltip mode={mode} locale={locale} />} cursor={{ fill: cssColor('sunk') }} />
        <Bar dataKey="baseScore" stackId="score" fill={cssColor('action')} maxBarSize={56} isAnimationActive={false}>
          {sorted.map((d) => (
            <Cell key={d.id} {...({ radius: d.bonusScore > 0 ? 0 : [6, 6, 0, 0] } as object)} />
          ))}
        </Bar>
        <Bar dataKey="bonusScore" stackId="score" fill={cssColor('tile-b')} stroke={cssColor('surface')} strokeWidth={2} radius={[6, 6, 0, 0]} maxBarSize={56} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
