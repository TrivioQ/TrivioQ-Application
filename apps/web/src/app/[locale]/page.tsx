import { getTranslations } from 'next-intl/server';
import { BellRing, Eye, Trophy } from 'lucide-react';
import { env } from 'env';
import { makeServerAPICallV1 } from '@/lib/api-server';
import { DayStrip } from '@/components/dashboard/day-strip';
import { SampleQuestion } from '@/components/sample-question';
import { ButtonLink, IconTile, StackCard, Tag, buttonClass } from '@/components/ui';

const EXAMPLE_DROPS = [
  ['9:06', 0.0125],
  ['10:12', 0.15],
  ['11:24', 0.3],
  ['12:36', 0.45],
] as const;

export default async function Home() {
  const t = await getTranslations('home');

  let categories: string[] = [];
  try {
    categories = (await makeServerAPICallV1<{ categories: { name: string }[] }>('categories/list', { next: { revalidate: 3600 } })).categories.map((c) => c.name);
  } catch (error) {
    console.error('Failed to fetch categories for home page:', error);
  }
  // Spread the examples across the alphabetical list so they show the range.
  const shown = 12;
  const examples = categories.length > shown ? Array.from({ length: shown }, (_, i) => categories[Math.floor((i * categories.length) / shown)]) : categories;

  const stores = [
    {
      href: env.NEXT_PUBLIC_APP_STORE_URL,
      label: t('appStore'),
      icon: (
        <svg className="w-6 h-6 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 4.54c.67-.82 1.13-1.96.99-3.1-.97.04-2.18.65-2.87 1.46-.62.72-1.16 1.88-1.01 3.01 1.09.08 2.22-.55 2.89-1.37z" />
        </svg>
      ),
    },
    {
      href: env.NEXT_PUBLIC_PLAY_STORE_URL,
      label: t('googlePlay'),
      icon: (
        <svg className="w-6 h-6 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#00D2FF" d="M3.609 1.814L13.792 12 3.61 22.186a2.37 2.37 0 0 1-.61-1.614V3.428c0-.623.228-1.205.61-1.614z" />
          <path fill="#FFD400" d="M17.26 8.532l-3.468 3.468 3.468 3.468 3.96-2.261a2.316 2.316 0 0 0 0-4.414l-3.96-2.261z" />
          <path fill="#00F076" d="M3.609 1.814L14.77 8.196l-2.446 2.446L3.609 1.814z" />
          <path fill="#FF3A44" d="M3.609 22.186l8.715-8.715 2.446 2.446-11.161 6.382z" />
        </svg>
      ),
    },
  ].filter((s) => s.href);

  const wrap = 'mx-auto max-w-[1200px] px-4 sm:px-6';
  const h2 = 'text-balance font-display text-[30px] font-semibold leading-[1.15] sm:text-[38px]';

  return (
    <>
      <section className={`${wrap} grid items-center gap-12 pb-20 pt-10 sm:pt-16 lg:grid-cols-2 lg:gap-14`}>
        <div className="flex flex-col gap-[22px]">
          <h1 className="text-balance font-display text-[40px] font-bold leading-[1.05] tracking-[-0.01em] sm:text-[60px]">{t('title')}</h1>
          <p className="max-w-[520px] text-lg leading-normal text-mute sm:text-[19px]">{t('description')}</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/signup" className="min-h-[52px] !text-base">
              {t('createAccount')}
            </ButtonLink>
            <ButtonLink href="/leaderboard" kind="line" className="min-h-[52px] !text-base">
              {t('leaderboardLink')}
            </ButtonLink>
          </div>
          {/* Shown once the store listing URLs are configured. */}
          {stores.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {stores.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className={buttonClass('line')}>
                  {s.icon}
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>
        <StackCard>
          <div className="mb-[18px] flex flex-wrap items-center justify-between gap-2">
            <p className="text-[15px] font-semibold">{t('tryOne')}</p>
            <Tag>{t('tryOneTag')}</Tag>
          </div>
          <SampleQuestion prompt={t('tryOnePrompt')} />
        </StackCard>
      </section>

      <section className="border-y border-line bg-surface">
        <div className={`${wrap} flex flex-col gap-10 py-14 sm:py-[72px]`}>
          <div className="flex max-w-[620px] flex-col gap-3">
            <h2 className={h2}>{t('howItWorks.heading')}</h2>
            <p className="text-lg text-mute">{t('howItWorks.description')}</p>
          </div>
          <ol className="grid gap-8 md:grid-cols-3">
            {(
              [
                ['tile-c', BellRing, t('howItWorks.step1Title'), t('howItWorks.step1Desc')],
                ['tile-b', Eye, t('howItWorks.step2Title'), t('howItWorks.step2Desc')],
                ['action', Trophy, t('howItWorks.step3Title'), t('howItWorks.step3Desc')],
              ] as const
            ).map(([tone, icon, title, desc], i) => (
              <li key={title} className="flex flex-col gap-3">
                <IconTile icon={icon} tone={tone} className="h-[60px] w-[60px] rounded-2xl [&>svg]:h-7 [&>svg]:w-7" />
                <h3 className="mt-1.5 font-display text-[22px] font-semibold">
                  {i + 1}. {title}
                </h3>
                <p className="text-mute">{desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${wrap} grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[2fr_3fr] lg:gap-14`}>
        <div className="flex flex-col gap-3.5">
          <h2 className={h2}>{t('window.heading')}</h2>
          <p className="text-lg text-mute">{t('window.description')}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-[18px] rounded-card border border-line bg-surface p-5 sm:p-7">
          <p className="font-semibold">{t('window.example')}</p>
          <DayStrip marks={[...EXAMPLE_DROPS.map(([label, at]) => ({ at, label, kind: 'correct' as const })), { at: 0.61, kind: 'live', label: t('window.live') }, { at: 0.77, kind: 'next', label: t('window.next') }]} progress={0.61} endLabel="17:00" summary={t('window.summary')} />
        </div>
      </section>

      {examples.length > 0 && (
        <section className={`${wrap} flex flex-col gap-6 pb-20`}>
          <div className="flex max-w-[640px] flex-col gap-3">
            <h2 className={h2}>{t('categories.heading', { count: categories.length })}</h2>
            <p className="text-lg text-mute">{t('categories.description')}</p>
          </div>
          <ul className="flex flex-wrap gap-2.5">
            {examples.map((name) => (
              <li key={name} className="rounded-control border border-line bg-surface px-4 py-3 font-medium">
                {name}
              </li>
            ))}
            {categories.length > examples.length && <li className="px-1 py-3 text-mute">{t('categories.more', { count: categories.length - examples.length })}</li>}
          </ul>
        </section>
      )}

      <section className="bg-panel text-white">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-6 py-14 sm:py-16`}>
          <h2 className={`${h2} max-w-[620px]`}>{t('closing')}</h2>
          <ButtonLink href="/signup" kind="inverse" className="min-h-[52px] !text-base">
            {t('createAccount')}
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
