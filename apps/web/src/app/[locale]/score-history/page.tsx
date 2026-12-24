import { getTranslations } from 'next-intl/server';
import { makeServerAPICallV1 } from '@/lib/api-server';
import { ScoreHistoryTabs } from '@/components/score-history-tabs';
import type { ScorePeriod } from '@/components/dashboard/score-trend-chart';
import { Card, EmptyState, H2, Page, PageHeader } from '@/components/ui';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('scoreHistoryTitle'),
    description: t('scoreHistoryDescription'),
  };
}

// Signed-out visitors never get here: the middleware sends them to /login.
export default async function ScoreHistoryPage() {
  const t = await getTranslations('scoreHistory');

  let scores: { weekly: ScorePeriod[]; monthly: ScorePeriod[] } | null = null;
  try {
    const [weekly, monthly] = await Promise.all([makeServerAPICallV1<{ history: ScorePeriod[] }>('users/me/score-history?period=weekly'), makeServerAPICallV1<{ history: ScorePeriod[] }>('users/me/score-history?period=monthly')]);
    scores = { weekly: weekly.history ?? [], monthly: monthly.history ?? [] };
  } catch (error) {
    console.error('[ScoreHistoryPage] Fetch failed:', error);
  }

  return (
    <Page className="max-w-[1036px]">
      <PageHeader title={t('title')} sub={t('subtitle')} />
      {scores ? <ScoreHistoryTabs {...scores} /> : <EmptyState title={t('fetchError')} body={t('fetchErrorBody')} />}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <H2 className="text-xl">{t('pointsTitle')}</H2>
          <dl className="mt-3.5 grid grid-cols-3 gap-3">
            {[
              [t('easyLabel'), 10],
              [t('mediumLabel'), 20],
              [t('hardLabel'), 30],
            ].map(([label, points]) => (
              <div key={label} className="flex flex-col-reverse gap-1">
                <dt className="text-[15px] text-mute">{label}</dt>
                <dd className="font-display text-[30px] font-bold leading-none">{points}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <H2 className="text-xl">{t('bonusPointsTitle')}</H2>
          <div className="mt-3.5 flex flex-col gap-2.5 text-[15px] text-mute">
            <p>
              <strong className="font-semibold text-ink">{t('weeklyBonusDesc')}</strong> {t('weeklyBonusNote')}
            </p>
            <p>
              <strong className="font-semibold text-ink">{t('monthlyBonusDesc')}</strong> {t('monthlyBonusNote')}
            </p>
          </div>
        </Card>
      </div>
    </Page>
  );
}
