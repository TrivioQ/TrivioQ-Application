import { getTranslations } from 'next-intl/server';
import { LegalPage } from '@/components/legal-page';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('termsTitle'),
    description: t('termsDescription'),
  };
}

export default function TermsPage() {
  return <LegalPage slug="terms" />;
}
