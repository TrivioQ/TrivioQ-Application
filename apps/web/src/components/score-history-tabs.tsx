'use client';

import { useState } from 'react';
import { ChartColumn } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import { ScoreTrendChart, formatPeriod, type ScoreMode, type ScorePeriod } from './dashboard/score-trend-chart';
import { ButtonLink, Card, EmptyState, Segmented, cx } from './ui';

/** The table lists everything; the chart stays readable with the most recent dozen. */
const CHART_PERIODS = 12;

export function ScoreHistoryTabs({ weekly, monthly }: { weekly: ScorePeriod[]; monthly: ScorePeriod[] }) {
  const t = useTranslations('scoreHistory');
  const locale = useLocale();
  const [mode, setMode] = useState<ScoreMode>('weekly');

  const rows = [...(mode === 'weekly' ? weekly : monthly)].sort((a, b) => new Date(b.periodStart).getTime() - new Date(a.periodStart).getTime());
  const th = 'px-3 py-3 font-semibold sm:px-4';
  const td = 'px-3 py-3.5 text-right tabular-nums sm:px-4';

  const toggle = (
    <Segmented
      label={t('periodHeader')}
      value={mode}
      onChange={setMode}
      options={[
        { value: 'weekly', label: t('weekly') },
        { value: 'monthly', label: t('monthly') },
      ]}
    />
  );

  if (rows.length === 0) {
    return (
      <>
        <div>{toggle}</div>
        <EmptyState icon={ChartColumn} title={t('noDataTitle')} body={t('noDataYet')} action={<ButtonLink href="/dashboard">{t('goToToday')}</ButtonLink>} />
      </>
    );
  }

  return (
    <>
      <Card className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {toggle}
          <div className="flex gap-[18px] text-sm text-mute">
            {[
              ['bg-action', t('triviaScoreHeader')],
              ['bg-tile-b', t('bonusLegend')],
            ].map(([color, label]) => (
              <span key={label} className="inline-flex items-center gap-2">
                <span className={cx('h-3.5 w-3.5 rounded', color)} />
                {label}
              </span>
            ))}
          </div>
        </div>
        <div role="group" aria-label={t('chartLabel')}>
          <ScoreTrendChart data={rows.slice(0, CHART_PERIODS)} mode={mode} />
        </div>
      </Card>

      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full text-left">
          <thead className="border-b border-line text-sm text-mute">
            <tr>
              <th scope="col" className={th}>
                {mode === 'weekly' ? t('weekOf') : t('month')}
              </th>
              <th scope="col" className={cx(th, 'hidden text-right sm:table-cell')}>
                {t('triviaScoreHeader')}
              </th>
              <th scope="col" className={cx(th, 'text-right')}>
                {t('bonusHeader')}
              </th>
              <th scope="col" className={cx(th, 'text-right')}>
                {t('totalHeader')}
              </th>
              <th scope="col" className={cx(th, 'text-right')}>
                {t('rankHeader')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="whitespace-nowrap px-3 py-3.5 font-semibold sm:px-4">
                  {formatPeriod(row.periodStart, mode, locale, true)}
                </th>
                <td className={cx(td, 'hidden sm:table-cell')}>{row.baseScore.toLocaleString()}</td>
                <td className={cx(td, row.bonusScore > 0 && 'font-semibold text-hot')}>{row.bonusScore > 0 ? `+${row.bonusScore.toLocaleString()}` : '0'}</td>
                <td className={cx(td, 'font-display text-[17px] font-bold')}>{row.totalScore.toLocaleString()}</td>
                <td className={td}>{row.rank ? `#${row.rank}` : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
