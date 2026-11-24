'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { getUserReferrals } from '@/app/actions/referral-actions';

type Person = { id: string; username: string; displayName: string | null; email: string; createdAt: Date; currentStreak: number; accountStatus: string };
type ReferralStatus = 'PENDING' | 'REWARDED';

interface ReferralsData {
  referralCode: string | null;
  referredBy: { status: ReferralStatus; rewardedAt: Date | null; createdAt: Date; referrer: Person } | null;
  referrals: Array<{ id: string; status: ReferralStatus; rewardedAt: Date | null; createdAt: Date; referred: Person }>;
  rewardedCount: number;
  maxRewards: number;
  atCap: boolean;
}

function StatusBadge({ status }: { status: ReferralStatus }) {
  const t = useTranslations('users.referralsTab');
  return <Badge variant={status === 'REWARDED' ? 'default' : 'secondary'}>{status === 'REWARDED' ? t('rewarded') : t('pending')}</Badge>;
}

function UserLink({ person }: { person: Person }) {
  const locale = useLocale();
  return (
    <>
      <Link href={`/${locale}/users/${person.username}`} className="font-medium text-primary hover:underline">
        {person.displayName || person.username}
      </Link>
      <div className="text-sm text-muted-foreground">{person.email}</div>
    </>
  );
}

export function ReferralsTab({ userId }: { userId: string }) {
  const t = useTranslations('users.referralsTab');
  const [data, setData] = useState<ReferralsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getUserReferrals(userId).then((result) => {
      if (cancelled) return;
      if (result.success && result.data) setData(result.data as ReferralsData);
      else setFailed(true);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) return <div>{t('loading')}</div>;
  if (failed || !data) return <div className="text-destructive">{t('loadFailed')}</div>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{t('referralCode')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-xl font-bold">{data.referralCode ?? '—'}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{t('invited')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.referrals.length}</div>
            <p className="text-xs text-muted-foreground">{t('pendingCount', { count: data.referrals.length - data.rewardedCount })}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{t('rewardsEarned')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.rewardedCount} / {data.maxRewards}
            </div>
            {data.atCap && <Badge variant="destructive">{t('atCap')}</Badge>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('referredByTitle')}</CardTitle>
          <CardDescription>{t('referredByDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          {data.referredBy ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <UserLink person={data.referredBy.referrer} />
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span>{t('referredOn', { date: new Date(data.referredBy.createdAt).toLocaleDateString() })}</span>
                <StatusBadge status={data.referredBy.status} />
              </div>
            </div>
          ) : (
            <div className="text-muted-foreground">{t('notReferred')}</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('referralsTitle')}</CardTitle>
          <CardDescription>{t('referralsDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          {data.referrals.length === 0 ? (
            <div className="py-6 text-center text-muted-foreground">{t('noReferrals')}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('user')}</TableHead>
                  <TableHead>{t('signedUp')}</TableHead>
                  <TableHead>{t('streak')}</TableHead>
                  <TableHead>{t('status')}</TableHead>
                  <TableHead>{t('rewardedAt')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.referrals.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <UserLink person={r.referred} />
                    </TableCell>
                    <TableCell>{new Date(r.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>{r.referred.currentStreak}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell>{r.rewardedAt ? new Date(r.rewardedAt).toLocaleDateString() : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
