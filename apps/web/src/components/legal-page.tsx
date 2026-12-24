import { marked } from 'marked';
import { getTranslations } from 'next-intl/server';
import { makeServerAPICallV1 } from '@/lib/api-server';
import { EmptyState } from '@/components/ui';

type LegalDoc = { title: string; content: string };

/** Terms and Privacy: Markdown from the API with a contents list built from its headings. */
export async function LegalPage({ slug }: { slug: 'terms' | 'privacy' }) {
  const t = await getTranslations('legal');
  const doc = await makeServerAPICallV1<LegalDoc>(`legal/${slug}`, { next: { revalidate: 3600 } }).catch(() => null);

  if (!doc) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-16 sm:px-6">
        <EmptyState title={t(slug === 'terms' ? 'termsUnavailable' : 'privacyUnavailable')} body={t('tryLater')} />
      </div>
    );
  }

  const sections: { id: string; html: string }[] = [];
  const html = (marked(doc.content) as string).replace(/<h2>([\s\S]*?)<\/h2>/g, (_match, inner: string) => {
    const id = `section-${sections.length + 1}`;
    // Headings may contain inline markup; the contents list only wants their text.
    sections.push({ id, html: inner.replace(/<[^>]+>/g, '') });
    return `<h2 id="${id}">${inner}</h2>`;
  });

  return (
    <div className="mx-auto grid max-w-[1200px] items-start gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[280px_minmax(0,720px)] lg:gap-16">
      {sections.length > 0 && (
        <nav aria-label={t('onThisPage')} className="hidden rounded-card border border-line bg-surface px-3 py-3.5 lg:sticky lg:top-6 lg:block lg:max-h-[calc(100vh-48px)] lg:overflow-y-auto">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="flex min-h-11 items-center rounded-control px-2.5 py-1 text-[15px] leading-snug hover:bg-sunk" dangerouslySetInnerHTML={{ __html: s.html }} />
          ))}
        </nav>
      )}
      <article className="prose max-w-none break-words prose-h1:text-4xl prose-h1:font-bold prose-h2:scroll-mt-6 prose-h2:text-[25px] prose-h2:font-semibold prose-h3:font-semibold sm:prose-h1:text-[44px]" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
