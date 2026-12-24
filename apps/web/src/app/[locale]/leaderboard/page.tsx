import { cookies } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { ErrorNotification } from '@/components/error-notification';
import { makeServerAPICallV1 } from '@/lib/api-server';
import { LeaderboardTabs, type LeaderboardUser } from '@/components/leaderboard-tabs';
import { Page, PageHeader } from '@/components/ui';

export const revalidate = 60; // Revalidate the leaderboard every 60 seconds

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('leaderboardTitle'),
    description: t('leaderboardDescription'),
  };
}

export default async function LeaderboardPage() {
  const t = await getTranslations('leaderboard');
  const isLoggedIn = !!cookies().get('tq_auth');

  let leaderboardData = {
    global: {
      weekly: [] as LeaderboardUser[],
      monthly: [] as LeaderboardUser[],
      alltime: [] as LeaderboardUser[],
    },
    friends: {
      weekly: [] as LeaderboardUser[],
      monthly: [] as LeaderboardUser[],
      alltime: [] as LeaderboardUser[],
    },
  };
  let fetchFailed = false;

  // Helper to safely fetch leaderboard data with a fallback
  async function safeFetchLeaderboard(path: string) {
    try {
      const res = await makeServerAPICallV1<{ leaderboard: LeaderboardUser[] }>(path);
      return res?.leaderboard ?? [];
    } catch (err) {
      console.error(`[LeaderboardPage] Failed to fetch ${path}:`, err);
      return [];
    }
  }

  try {
    const [gw, gm, ga] = await Promise.all([safeFetchLeaderboard('leaderboards/global?period=weekly'), safeFetchLeaderboard('leaderboards/global?period=monthly'), safeFetchLeaderboard('leaderboards/global?period=alltime')]);

    leaderboardData.global = { weekly: gw, monthly: gm, alltime: ga };

    if (isLoggedIn) {
      const [fw, fm, fa] = await Promise.all([safeFetchLeaderboard('leaderboards/friends?period=weekly'), safeFetchLeaderboard('leaderboards/friends?period=monthly'), safeFetchLeaderboard('leaderboards/friends?period=alltime')]);
      leaderboardData.friends = { weekly: fw, monthly: fm, alltime: fa };
    }
  } catch (error) {
    console.error('[LeaderboardPage] Unexpected error in data orchestration:', error);
    fetchFailed = true;
  }

  return (
    <Page className="max-w-[996px]">
      <PageHeader title={t('title')} sub={t('subtitle')} />
      {fetchFailed ? <ErrorNotification message={t('fetchError')} /> : <LeaderboardTabs initialData={leaderboardData} isLoggedIn={isLoggedIn} />}
    </Page>
  );
}
