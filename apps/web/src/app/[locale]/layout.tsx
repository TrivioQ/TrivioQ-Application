import { cookies } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Providers } from '@/components/providers';
import { AppShell } from '@/components/shell';
import { ThemeScript } from '@/components/theme-script';
import { Theme } from '@/context/ThemeContext';
import { fontVariables } from '@/lib/fonts';
import '../globals.css';

export async function generateMetadata() {
  const t = await getTranslations('metadata');
  return {
    title: t('homeTitle'),
    description: t('homeDescription'),
    icons: {
      icon: '/favicon.png',
    },
  };
}

export default async function RootLayout({ children, params: { locale } }: { children: React.ReactNode; params: { locale: string } }) {
  const messages = await getMessages();
  const initialTheme = (cookies().get('theme')?.value as Theme) || 'system';
  const hasSession = !!cookies().get('tq_auth');

  return (
    <html lang={locale} className={`${fontVariables} ${initialTheme !== 'system' ? initialTheme : ''}`} suppressHydrationWarning>
      <body>
        <ThemeScript />
        <NextIntlClientProvider messages={messages}>
          <Providers initialTheme={initialTheme}>
            <AppShell hasSession={hasSession}>{children}</AppShell>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
