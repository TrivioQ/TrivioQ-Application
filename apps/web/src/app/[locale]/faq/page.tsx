import { getTranslations } from 'next-intl/server';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { makeServerAPICallV1 } from '@/lib/api-server';
import { ButtonLink, EmptyState } from '@/components/ui';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('faqTitle'),
    description: t('faqDescription'),
  };
}

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export default async function FAQPage() {
  const t = await getTranslations('faq');
  let faqs: FAQItem[] = [];
  try {
    faqs = await makeServerAPICallV1<FAQItem[]>('faqs');
  } catch (error) {
    console.error('[FAQPage] Failed to fetch FAQs:', error);
  }

  return (
    <div className="mx-auto grid max-w-[1200px] items-start gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:pb-24">
      <div className="flex flex-col items-start gap-[18px]">
        <h1 className="text-balance font-display text-4xl font-bold leading-[1.1] sm:text-[44px]">{t('title')}</h1>
        <p className="text-lg text-mute">{t('subtitle')}</p>
        <ButtonLink href="mailto:support@trivioq.com" icon={MessageCircle}>
          {t('contactSupport')}
        </ButtonLink>
      </div>
      {faqs.length > 0 ? (
        <div className="divide-y divide-line rounded-card border border-line bg-surface px-5 py-1 sm:px-7">
          {faqs.map((faq, i) => (
            <details key={faq.id} open={i === 0} className="group">
              <summary className="flex min-h-[68px] cursor-pointer items-center justify-between gap-4 py-3 font-display text-[19px] font-semibold">
                {faq.question}
                <ChevronDown className="h-5 w-5 shrink-0 text-mute transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="max-w-[62ch] whitespace-pre-line pb-[22px] text-mute">{faq.answer}</p>
            </details>
          ))}
        </div>
      ) : (
        <EmptyState title={t('noFaqs')} body={t('noFaqsBody')} />
      )}
    </div>
  );
}
