import { getTranslations } from 'next-intl/server';
import { YouView } from './you-view';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return { title: t('youTitle') };
}

export default function YouPage() {
  return <YouView />;
}
