import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { SubscriptionSettings } from '@/components/subscription-settings';
import { Page } from '@/components/ui';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('subscriptionTitle'),
    description: t('subscriptionDescription'),
  };
}

export default async function SubscriptionPage() {
  const hasCookie = !!cookies().get('tq_auth');
  if (!hasCookie) redirect('/login');

  return (
    <Page className="max-w-[956px]">
      <SubscriptionSettings />
    </Page>
  );
}
