'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { useTranslations } from 'next-intl';
import type { ReferralFilter as ReferralFilterValue } from '@/app/actions/user-actions';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const OPTIONS: ReferralFilterValue[] = ['referred', 'referrer', 'heavy', 'atCap'];

interface ReferralFilterProps {
  current?: ReferralFilterValue;
}

/** Referral views for the users table. "heavy" and "atCap" are the abuse-review shortcuts. */
export function ReferralFilter({ current }: ReferralFilterProps) {
  const t = useTranslations('users.referralFilter');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const setFilter = (value: ReferralFilterValue | undefined) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', '1');
    if (value) params.set('referral', value);
    else params.delete('referral');
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
  };

  return (
    <div className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-background p-1" role="group" aria-label={t('label')}>
      <button onClick={() => setFilter(undefined)} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), !current && 'bg-muted font-semibold')}>
        {t('all')}
      </button>
      {OPTIONS.map((option) => (
        <button key={option} onClick={() => setFilter(option)} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), current === option && 'bg-muted font-semibold')}>
          {t(option)}
        </button>
      ))}
    </div>
  );
}
