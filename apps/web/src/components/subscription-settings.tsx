'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { makeAPICallV1 } from '@/lib/api';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, LoaderCircle, Minus, Plus, TriangleAlert } from 'lucide-react';
import { useDropLimits } from '@/lib/queries';
import { Button, ButtonLink, Card, EmptyState, H2, PageHeader, Skeleton, cx } from './ui';

// ── Types ─────────────────────────────────────────────────────────────────────

type SubscriptionStatus = 'PREMIUM' | 'PLUS' | 'FREE' | 'TRIAL';

interface SubscriptionData {
  currentStatus: SubscriptionStatus;
  subscriptionExpiresAt: string | null;
  onDemandTokensAvailable: number;
  isAutoRenewalEnabled: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string | null, locale: string, fallback: string): string {
  if (!iso) return fallback;
  return new Date(iso).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

export function SubscriptionSettings() {
  const t = useTranslations('subscription');
  const tc = useTranslations('common');
  const locale = useLocale();

  const queryClient = useQueryClient();
  const limits = useDropLimits();
  const [data, setData] = useState<SubscriptionData | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [daysToSpend, setDaysToSpend] = useState(1);
  const [activating, setActivating] = useState(false);

  const fetchStatus = useCallback(async () => {
    setFetchError(false);
    try {
      const result = await makeAPICallV1<SubscriptionData>('subscriptions/status');
      setData(result);
      setDaysToSpend(1);
    } catch {
      setFetchError(true);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleActivate = async () => {
    if (!data || daysToSpend < 1) return;
    setActivating(true);
    try {
      await makeAPICallV1('subscriptions/activate-vault', {
        method: 'POST',
        body: { daysToActivate: daysToSpend },
      });
      toast.success(t('vaultActivated'));
      queryClient.invalidateQueries({ queryKey: ['userProfile'] });
      await fetchStatus();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('activationFailed'));
    } finally {
      setActivating(false);
    }
  };

  if (loadingData) {
    return (
      <>
        <PageHeader title={t('title')} />
        <Skeleton className="h-72" />
      </>
    );
  }

  if (fetchError || !data) {
    return (
      <>
        <PageHeader title={t('title')} />
        <EmptyState
          icon={TriangleAlert}
          title={t('loadFailed')}
          action={
            <Button kind="line" onClick={fetchStatus}>
              {tc('retry')}
            </Button>
          }
        />
      </>
    );
  }

  const { currentStatus, subscriptionExpiresAt, onDemandTokensAvailable: banked, isAutoRenewalEnabled } = data;
  const isPremium = currentStatus === 'PREMIUM';
  const canActivate = !isPremium && banked > 0;
  const premiumColumn = 'bg-accent-soft';
  const cell = 'px-3 py-3.5 text-center sm:px-4';

  const included = (yes: boolean) => (yes ? <Check role="img" aria-label={t('included')} className="mx-auto h-5 w-5 text-accent" /> : <Minus role="img" aria-label={t('notIncluded')} className="mx-auto h-5 w-5 text-mute" />);
  const rows = [
    { label: t('rowDrops'), free: t('upTo', { count: limits.free }), premium: <strong>{t('upTo', { count: limits.premium })}</strong> },
    { label: t('rowOnDemand'), free: included(false), premium: included(true) },
    { label: t('rowSocial'), free: included(true), premium: included(true) },
  ];

  return (
    <>
      <PageHeader title={t('title')} sub={t(`status.${currentStatus}`)} />

      {currentStatus !== 'FREE' && subscriptionExpiresAt && (
        <p className="inline-flex items-center gap-2.5 self-start rounded-option bg-accent-soft px-4 py-3 font-semibold text-accent">
          <CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" />
          {t(isPremium && isAutoRenewalEnabled ? 'renewsOn' : 'expiresOn', { date: formatDate(subscriptionExpiresAt, locale, tc('dashPlaceholder')) })}
        </p>
      )}

      <div className="overflow-hidden rounded-card border border-line bg-surface">
        <table className="w-full table-fixed">
          <thead className="border-b border-line">
            <tr>
              <th scope="col" className="w-[44%] px-3 py-4 text-left text-[15px] font-semibold text-mute sm:px-4">
                {t('compare')}
              </th>
              <th scope="col" className="px-3 py-4 font-display text-lg font-bold sm:text-xl">
                {t('free')}
              </th>
              <th scope="col" className={cx('px-3 py-4 font-display text-lg font-bold sm:text-xl', premiumColumn)}>
                {t('premium')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="px-3 py-3.5 text-left font-medium sm:px-4">
                  {row.label}
                </th>
                <td className={cell}>{row.free}</td>
                <td className={cx(cell, premiumColumn)}>{row.premium}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Card className="flex flex-wrap items-center gap-6">
        <div className="flex min-w-[260px] flex-1 flex-col gap-2">
          <H2>{t('bankedDaysTitle')}</H2>
          <p className="text-mute">{t('bankedDaysDesc')}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            {banked > 0 && banked <= 10 && (
              <div aria-hidden="true" className="flex flex-wrap gap-1.5">
                {Array.from({ length: banked }, (_, i) => (
                  <span key={i} className={cx('h-9 w-9 rounded-control', canActivate && i < daysToSpend ? 'bg-tile-b' : 'bg-tile-c')} />
                ))}
              </div>
            )}
            <strong className="font-display text-xl font-bold">{t('banked', { count: banked })}</strong>
          </div>
        </div>

        {canActivate && (
          <div className="flex flex-col gap-3">
            <div role="group" aria-label={t('daysToActivate')} className="flex items-center gap-1.5">
              <Button kind="line" className="w-[46px] !px-0" aria-label={t('oneLess')} onClick={() => setDaysToSpend((v) => Math.max(1, v - 1))} disabled={daysToSpend <= 1}>
                <Minus className="h-[18px] w-[18px]" aria-hidden="true" />
              </Button>
              <span aria-live="polite" className="min-w-[92px] text-center font-display text-xl font-bold">
                {t('dayCount', { count: daysToSpend })}
              </span>
              <Button kind="line" className="w-[46px] !px-0" aria-label={t('oneMore')} onClick={() => setDaysToSpend((v) => Math.min(banked, v + 1))} disabled={daysToSpend >= banked}>
                <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
              </Button>
            </div>
            <Button onClick={handleActivate} disabled={activating}>
              {activating && <LoaderCircle className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />}
              {activating ? t('activating') : t('activateDays', { count: daysToSpend })}
            </Button>
          </div>
        )}

        {isPremium && banked > 0 && <p className="w-full text-[15px] text-mute">{t('daysLockedMessage')}</p>}
        {!isPremium && banked === 0 && (
          <div className="flex w-full flex-wrap gap-2.5">
            <ButtonLink href="/friends">{t('inviteFriends')}</ButtonLink>
            <ButtonLink href="/leaderboard" kind="line">
              {t('seeLeaderboard')}
            </ButtonLink>
          </div>
        )}
      </Card>
    </>
  );
}
