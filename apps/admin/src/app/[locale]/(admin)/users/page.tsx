import { Suspense } from 'react';
import { getUsers, type ReferralFilter as ReferralFilterValue } from '@/app/actions/user-actions';
import { columns } from '@/components/users-table/columns';
import { DataTable } from '@/components/users-table/data-table';
import { SubscriptionTier } from '@trivioq/database';
import { TierFilter } from '@/components/users-table/tier-filter';
import { ReferralFilter } from '@/components/users-table/referral-filter';
import { getTranslations } from 'next-intl/server';

const PAGE_SIZE = 20;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const t = await getTranslations('users');
  const params = await searchParams;
  const page = typeof params.page === 'string' ? parseInt(params.page, 10) : 1;
  const search = typeof params.search === 'string' ? params.search : undefined;
  const tier = typeof params.tier === 'string' ? (params.tier as SubscriptionTier) : undefined;
  const referral = typeof params.referral === 'string' && ['referred', 'referrer', 'heavy', 'atCap'].includes(params.referral) ? (params.referral as ReferralFilterValue) : undefined;
  const sortBy = typeof params.sortBy === 'string' ? params.sortBy : 'lastLogin';
  const sortOrder = typeof params.sortOrder === 'string' ? (params.sortOrder as 'asc' | 'desc') : 'desc';

  const result = await getUsers({ page, search, tier, referral, sortBy, sortOrder });
  const data = result.success && result.data ? result.data : [];
  const totalPages = result.success && result.totalPages ? result.totalPages : 1;
  const total = result.success && result.total ? result.total : undefined;
  const counts = result.success && result.counts ? result.counts : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{t('title')}</h1>
        <p className="text-muted-foreground mt-2">{t('description')}</p>
      </div>

      {result.error && <div className="bg-red-50 text-red-600 p-4 rounded-md">{result.error}</div>}

      <Suspense>
        <DataTable columns={columns} data={data} pageCount={totalPages} currentPage={page} search={search} total={total} pageSize={PAGE_SIZE} filterSlot={
            <>
              <TierFilter current={tier} counts={counts} />
              <ReferralFilter current={referral} />
            </>
          } />
      </Suspense>
    </div>
  );
}
