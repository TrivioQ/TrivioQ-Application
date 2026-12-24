import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { makeServerAPICallV1 } from '@/lib/api-server';
import { TodayView } from '@/components/dashboard/today-view';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('dashboardTitle'),
    description: t('dashboardDescription'),
  };
}

interface UserProfile {
  username: string;
  displayName: string | null;
  onboardingComplete: boolean;
}

// Signed-out visitors never get here: the middleware sends them to /login.
export default async function WebDashboard() {
  let profile: UserProfile | null = null;
  try {
    profile = await makeServerAPICallV1<UserProfile>('users/me');
  } catch (err) {
    console.error('[WebDashboard] Fetch failed:', err);
  }

  // Gate: an unfinished-onboarding user typing /dashboard directly must be sent to wizard.
  if (profile && profile.onboardingComplete === false) {
    redirect('/get-started');
  }

  return <TodayView name={profile ? profile.displayName || profile.username : null} />;
}
