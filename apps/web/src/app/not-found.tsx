import { cookies } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { Providers } from '@/components/providers';
import { SiteLayout } from '@/components/shell';
import { ThemeScript } from '@/components/theme-script';
import { ButtonLink, StackCard, Tag } from '@/components/ui';
import { Theme } from '@/context/ThemeContext';
import { fontVariables } from '@/lib/fonts';
import messages from '../../messages/en.json';
// This page renders outside `[locale]/layout.tsx`, so it has to load the styles,
// fonts and theme itself.
import './globals.css';

export const metadata = { title: messages.metadata.notFoundTitle };

export default function NotFound() {
  const t = messages.notFound;
  const initialTheme = (cookies().get('theme')?.value as Theme) || 'system';

  return (
    <html lang="en" className={`${fontVariables} ${initialTheme !== 'system' ? initialTheme : ''}`} suppressHydrationWarning>
      <body>
        <ThemeScript />
        <NextIntlClientProvider locale="en" messages={messages}>
          <Providers initialTheme={initialTheme}>
            <SiteLayout path="" signedIn={!!cookies().get('tq_auth')}>
              <div className="mx-auto max-w-[608px] px-4 py-16 sm:px-6 sm:py-20">
                <StackCard>
                  <div className="flex flex-col items-start gap-4">
                    <Tag>{t.tag}</Tag>
                    <h1 className="text-balance font-display text-[34px] font-bold leading-[1.1] sm:text-[40px]">{t.title}</h1>
                    <p className="text-lg text-mute">{t.message}</p>
                    <div className="flex flex-wrap gap-2.5">
                      <ButtonLink href="/">{t.goHome}</ButtonLink>
                      <ButtonLink href="/faq" kind="line">
                        {t.faq}
                      </ButtonLink>
                    </div>
                  </div>
                </StackCard>
              </div>
            </SiteLayout>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
