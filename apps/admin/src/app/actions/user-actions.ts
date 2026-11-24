'use server';

import { PrismaClient, SubscriptionTier, Prisma } from '@trivioq/database';
import { revalidatePath } from 'next/cache';

const prisma = new PrismaClient();

/** Referral views for the users table: referred users, referrers, heavy referrers (abuse review), referrers at the reward cap. */
export type ReferralFilter = 'referred' | 'referrer' | 'heavy' | 'atCap';

/** A referrer with at least this many referrals is flagged for abuse review. */
const HEAVY_REFERRER_THRESHOLD = 5;
const DEFAULT_MAX_REWARDS = 10;

async function referralWhere(filter: ReferralFilter | undefined): Promise<Prisma.UserWhereInput> {
  switch (filter) {
    case 'referred':
      return { referralReceived: { isNot: null } };
    case 'referrer':
      return { referralsMade: { some: {} } };
    case 'heavy': {
      const groups = await prisma.referral.groupBy({ by: ['referrerId'], _count: { _all: true }, having: { referrerId: { _count: { gte: HEAVY_REFERRER_THRESHOLD } } } });
      return { id: { in: groups.map((g) => g.referrerId) } };
    }
    case 'atCap': {
      const setting = await prisma.setting.findUnique({ where: { key: 'referral_max_rewards_per_user' }, select: { value: true } });
      const parsed = setting ? parseInt(setting.value, 10) : NaN;
      const cap = Number.isFinite(parsed) ? parsed : DEFAULT_MAX_REWARDS;
      const groups = await prisma.referral.groupBy({ by: ['referrerId'], where: { status: 'REWARDED' }, _count: { _all: true }, having: { referrerId: { _count: { gte: cap } } } });
      return { id: { in: groups.map((g) => g.referrerId) } };
    }
    default:
      return {};
  }
}

export type UserFilters = {
  search?: string;
  tier?: SubscriptionTier;
  referral?: ReferralFilter;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
};

export async function getUsers(filters: UserFilters = {}) {
  const { search, tier, referral, page = 1, pageSize = 20, sortBy = 'lastLogin', sortOrder = 'desc' } = filters;
  try {
    const searchWhere = search
      ? {
          OR: [{ username: { contains: search, mode: 'insensitive' as const } }, { email: { contains: search, mode: 'insensitive' as const } }],
        }
      : {};

    const where: Prisma.UserWhereInput = {
      ...searchWhere,
      ...(tier ? { subscriptionTier: tier } : {}),
      ...(await referralWhere(referral)),
    };

    // "referrals" sorts by how many users this user has referred (relation count).
    const orderBy: Prisma.UserOrderByWithRelationInput = sortBy === 'referrals' ? { referralsMade: { _count: sortOrder } } : { [sortBy]: sortOrder };

    const skip = (page - 1) * pageSize;

    const [total, data, tierGroups, totalAll] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy,
        skip,
        take: pageSize,
        include: {
          _count: { select: { referralsMade: true } },
          referralReceived: { select: { status: true, referrer: { select: { username: true } } } },
        },
      }),
      prisma.user.groupBy({
        by: ['subscriptionTier'],
        where: searchWhere,
        _count: { _all: true },
      }),
      prisma.user.count({ where: searchWhere }),
    ]);

    const counts: Record<string, number> = {
      all: totalAll,
      FREE: 0,
      PREMIUM: 0,
    };

    tierGroups.forEach((g) => {
      counts[g.subscriptionTier] = g._count._all;
    });

    return {
      success: true,
      data,
      total,
      counts,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  } catch (error) {
    console.error('Failed to fetch users:', error);
    return { success: false, error: 'Failed to fetch users' };
  }
}

export async function toggleUserTier(userId: string, currentTier: SubscriptionTier) {
  try {
    const newTier = currentTier === 'FREE' ? 'PREMIUM' : 'FREE';
    const now = new Date();
    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { 
          subscriptionTier: newTier,
          ...(newTier === 'FREE' ? { subscriptionExpiresAt: null } : {})
        },
      }),
      prisma.userSubscriptionHistory.create({
        data: { 
          userId, 
          tier: newTier, 
          source: 'ADMIN_GRANT', 
          startedAt: now,
          expiresAt: null
        },
      }),
    ]);
    revalidatePath('/users');
    return { success: true };
  } catch (error) {
    console.error('Failed to update user tier:', error);
    return { success: false, error: 'Failed to update user tier' };
  }
}

export async function updateUser(
  userId: string,
  data: {
    email: string;
    username: string;
    displayName?: string;
    dateOfBirth?: string;
    subscriptionTier: SubscriptionTier;
    subscriptionExpiresAt?: string;
    activeWindowStart: string;
    activeWindowEnd: string;
    onDemandTokens: number;
  },
) {
  try {
    const now = new Date();
    const existing = await prisma.user.findUnique({ where: { id: userId }, select: { subscriptionTier: true, subscriptionExpiresAt: true } });
    const tierChanged = existing && existing.subscriptionTier !== data.subscriptionTier;

    const expiresAt = data.subscriptionTier === 'FREE' 
      ? null 
      : (data.subscriptionExpiresAt 
        ? (() => {
            const d = new Date(data.subscriptionExpiresAt);
            d.setUTCHours(23, 59, 59, 999);
            return d;
          })() 
        : undefined);

    const expiresAtChanged = existing && 
      (existing.subscriptionExpiresAt?.getTime() !== expiresAt?.getTime());

    const ops: Prisma.PrismaPromise<unknown>[] = [
      prisma.user.update({
        where: { id: userId },
        data: {
          email: data.email,
          username: data.username,
          displayName: data.displayName,
          dateOfBirth: data.dateOfBirth || undefined,
          subscriptionTier: data.subscriptionTier,
          subscriptionExpiresAt: expiresAt,
          activeWindowStart: new Date(data.activeWindowStart),
          activeWindowEnd: new Date(data.activeWindowEnd),
          onDemandTokens: data.onDemandTokens,
        },
      }),
    ];

    if (tierChanged || expiresAtChanged) {
      ops.push(
        prisma.userSubscriptionHistory.create({
          data: { 
            userId, 
            tier: data.subscriptionTier, 
            source: 'ADMIN_GRANT', 
            startedAt: now,
            expiresAt: expiresAt
          },
        }),
      );
    }

    await prisma.$transaction(ops);
    revalidatePath('/users');
    return { success: true };
  } catch (error) {
    console.error('Failed to update user:', error);
    return { success: false, error: 'Failed to update user. Username must be unique.' };
  }
}

export async function searchUsersByUsername(query: string) {
  if (!query.trim()) return { success: true, data: [] };
  try {
    const data = await prisma.user.findMany({
      where: { username: { contains: query, mode: 'insensitive' } },
      select: { id: true, username: true, email: true, subscriptionTier: true },
      take: 8,
      orderBy: { username: 'asc' },
    });
    return { success: true, data };
  } catch (error) {
    console.error('Failed to search users:', error);
    return { success: false, data: [], error: 'Search failed' };
  }
}

export async function getSubscriptionHistory(userId: string, page = 1, pageSize = 20) {
  try {
    const skip = (page - 1) * pageSize;
    const [total, data] = await Promise.all([
      prisma.userSubscriptionHistory.count({ where: { userId } }),
      prisma.userSubscriptionHistory.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ]);
    return {
      success: true,
      data,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  } catch (error) {
    console.error('Failed to fetch subscription history:', error);
    return { success: false, data: [], total: 0, page, pageSize, totalPages: 1, error: 'Failed to load history' };
  }
}

export async function deleteUser(userId: string) {
  try {
    const scheduledDeletionAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: 'PENDING_DELETION',
        scheduledDeletionAt,
        deletionWarningSent: false
      }
    });
    revalidatePath('/users');
    return { success: true };
  } catch (error) {
    console.error('Failed to delete user:', error);
    return { success: false, error: 'Failed to delete user.' };
  }
}
