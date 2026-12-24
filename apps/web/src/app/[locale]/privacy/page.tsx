import { getTranslations } from 'next-intl/server';
import { LegalPage } from '@/components/legal-page';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('privacyTitle'),
    description: t('privacyDescription'),
  };
}

export default function PrivacyPage() {
  return <LegalPage slug="privacy" />;
}
