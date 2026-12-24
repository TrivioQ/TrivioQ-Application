import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { makeServerAPICallV1 } from '@/lib/api-server';
import { Page, PageHeader } from '@/components/ui';
import { SettingsForm } from './settings-form';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('settingsTitle'),
    description: t('settingsDescription'),
  };
}

export default async function SettingsPage() {
  const t = await getTranslations('settings');
  const hasCookie = !!cookies().get('tq_auth');

  if (!hasCookie) {
    redirect('/login');
  }

  let user = null;
  try {
    user = await makeServerAPICallV1<any>('users/me');
  } catch (err) {
    console.error('[SettingsPage] Failed to fetch user:', err);
    // If we can't even fetch the user, something is wrong with auth
    redirect('/login');
  }

  return (
    <Page>
      <PageHeader title={t('title')} />
      <SettingsForm initialUser={user} />
    </Page>
  );
}
