'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { LoaderCircle } from 'lucide-react';
import { Brand } from './shell';
import { ThemeToggle } from './theme-toggle';
import { StackCard, Tag, buttonClass } from './ui';

export function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-busy="true">
      <LoaderCircle className="h-10 w-10 animate-spin text-accent" aria-hidden="true" />
    </div>
  );
}

export function GoogleButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={buttonClass('line', 'min-h-[50px] w-full !text-base')}>
      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12.0003 4.75C13.7703 4.75 15.3553 5.36002 16.6053 6.54998L20.0303 3.125C17.9502 1.19 15.2353 0 12.0003 0C7.31028 0 3.25527 2.69 1.28027 6.60998L5.27028 9.70498C6.21525 6.86002 8.87028 4.75 12.0003 4.75Z" fill="#EA4335" />
        <path d="M23.49 12.275C23.49 11.49 23.415 10.73 23.3 10H12V14.51H18.47C18.18 15.99 17.34 17.25 16.08 18.1L19.945 21.1C22.2 19.01 23.49 15.92 23.49 12.275Z" fill="#4285F4" />
        <path d="M5.26498 14.2949C5.02498 13.5699 4.88501 12.7999 4.88501 11.9999C4.88501 11.1999 5.01998 10.4299 5.26498 9.7049L1.275 6.60986C0.46 8.22986 0 10.0599 0 11.9999C0 13.9399 0.46 15.7699 1.28 17.3899L5.26498 14.2949Z" fill="#FBBC05" />
        <path d="M12.0004 24.0001C15.2404 24.0001 17.9654 22.935 19.9454 21.095L16.0804 18.095C15.0054 18.82 13.6204 19.245 12.0004 19.245C8.8704 19.245 6.21537 17.135 5.26538 14.29L1.27539 17.385C3.25539 21.31 7.3104 24.0001 12.0004 24.0001Z" fill="#34A853" />
      </svg>
      {children}
    </button>
  );
}

export function OrDivider() {
  const t = useTranslations('auth');
  return (
    <div className="flex items-center gap-3.5 text-sm text-mute">
      <span className="h-px flex-1 bg-line" />
      {t('orUseEmail')}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** Form on one side, an example of what people sign up for on the other. */
export function AuthLayout({ title, sub, children }: { title: string; sub: ReactNode; children: ReactNode }) {
  const t = useTranslations('auth');
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col gap-8 px-5 pb-12 pt-5 sm:px-10 xl:px-[72px]">
        <div className="flex items-center justify-between">
          <Brand />
          <ThemeToggle />
        </div>
        <div className="m-auto flex w-full max-w-[440px] flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[32px] font-bold leading-[1.1] sm:text-4xl">{title}</h1>
            <p className="text-mute">{sub}</p>
          </div>
          {children}
        </div>
      </div>
      <aside aria-label={t('sampleLabel')} className="hidden items-center bg-panel px-10 py-14 lg:flex xl:px-[72px]">
        <div className="mx-auto w-full max-w-[460px]">
          <StackCard className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-2">
              <Tag>{t('sampleCategory')}</Tag>
              <Tag>{t('sampleLevel')}</Tag>
              <Tag>{t('samplePoints')}</Tag>
            </div>
            <p className="font-display text-[28px] font-semibold leading-tight">{t('sampleQuestion')}</p>
            <ul className="flex flex-col gap-2.5">
              {[t('sampleO1'), t('sampleO2'), t('sampleO3'), t('sampleO4')].map((option, i) => (
                <li key={option} className="flex min-h-[54px] items-center gap-3.5 rounded-option border-2 border-line px-3.5 py-2 font-semibold">
                  <span aria-hidden="true" className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg bg-sunk font-display text-[15px]">
                    {'ABCD'[i]}
                  </span>
                  {option}
                </li>
              ))}
            </ul>
          </StackCard>
        </div>
      </aside>
    </div>
  );
}
