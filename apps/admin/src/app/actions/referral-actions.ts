'use server';

import { prisma } from '@trivioq/database';
import { unstable_noStore as noStore } from 'next/cache';

/** Same default the API uses (services/referral-service.ts) when the Setting row is missing. */
const DEFAULT_MAX_REWARDS = 10;

const personSelect = { id: true, username: true, displayName: true, email: true, createdAt: true, currentStreak: true, accountStatus: true } as const;

export async function getUserReferrals(userId: string) {
  noStore();
  try {
    const [user, referredBy, referrals, capSetting] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true, referredById: true } }),
      // The Referral row is the source of truth for who referred this user and the reward state.
      prisma.referral.findUnique({
        where: { referredId: userId },
        select: { status: true, rewardedAt: true, createdAt: true, referrer: { select: personSelect } },
      }),
      prisma.referral.findMany({
        where: { referrerId: userId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, status: true, rewardedAt: true, createdAt: true, referred: { select: personSelect } },
      }),
      prisma.setting.findUnique({ where: { key: 'referral_max_rewards_per_user' }, select: { value: true } }),
    ]);

    if (!user) return { success: false, error: 'User not found' };

    const parsedCap = capSetting ? parseInt(capSetting.value, 10) : NaN;
    const maxRewards = Number.isFinite(parsedCap) ? parsedCap : DEFAULT_MAX_REWARDS;
    const rewardedCount = referrals.filter((r) => r.status === 'REWARDED').length;

    return {
      success: true,
      data: {
        referralCode: user.referralCode,
        referredBy,
        referrals,
        rewardedCount,
        maxRewards,
        atCap: rewardedCount >= maxRewards,
      },
    };
  } catch (error) {
    console.error('Failed to get user referrals:', error);
    return { success: false, error: 'Failed to fetch referrals' };
  }
}
