import { randomInt } from 'crypto';
import { prisma } from '@trivioq/database';
import { getSettingNumber } from '../utils/settings';
import { notificationService } from './notification-service';

/**
 * Referral program.
 *
 * - Every user has a short unique `referralCode` (the invite link carries it).
 *   Legacy links that carry the raw user id are still resolved.
 * - Signing up with a valid code creates a `Referral` row (PENDING) and an
 *   ACCEPTED friendship between referrer and new user.
 * - When the referred user reaches a streak of REFERRAL_STREAK_TARGET correct
 *   answers in a row, the referrer is rewarded ONE on-demand token — exactly
 *   once per referral (`Referral.status` flips PENDING → REWARDED atomically).
 *
 * Tunable settings (Setting table, with these defaults):
 *   referral_streak_target          (3)   streak the referred user must reach
 *   referral_max_rewards_per_user   (10)  lifetime cap of rewarded referrals per referrer
 *   referral_min_account_age_hours  (24)  referred account must be at least this old
 */

// No 0/O/1/I/L — easy to read out loud and type by hand.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function generateReferralCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim();
  return code.length > 0 && code.length <= 64 ? code : null;
}

/** Resolve a referral code (or a legacy user-id link) to the referrer's user id. */
export async function resolveReferrerId(raw: unknown): Promise<string | null> {
  const code = normalizeReferralCode(raw);
  if (!code) return null;

  const byCode = await prisma.user.findUnique({ where: { referralCode: code.toUpperCase() }, select: { id: true, accountStatus: true } });
  if (byCode) return byCode.accountStatus === 'ACTIVE' ? byCode.id : null;

  // Legacy invite links carried the referrer's user id.
  if (UUID_RE.test(code)) {
    const byId = await prisma.user.findUnique({ where: { id: code }, select: { id: true, accountStatus: true } });
    if (byId && byId.accountStatus === 'ACTIVE') return byId.id;
  }
  return null;
}

/**
 * Called after any change that may have raised a user's currentStreak.
 * Idempotent and safe to call on every correct answer; never throws.
 */
export async function grantReferralRewardIfEligible(userId: string): Promise<void> {
  try {
    const [streakTarget, maxRewards, minAgeHours] = await Promise.all([
      getSettingNumber('referral_streak_target', 3),
      getSettingNumber('referral_max_rewards_per_user', 10),
      getSettingNumber('referral_min_account_age_hours', 24),
    ]);

    const reward = await prisma.$transaction(async (tx) => {
      const referral = await tx.referral.findUnique({
        where: { referredId: userId },
        include: { referred: { select: { currentStreak: true, createdAt: true, accountStatus: true } } },
      });
      if (!referral || referral.status !== 'PENDING') return null;
      if (referral.referred.accountStatus !== 'ACTIVE') return null;
      if (referral.referred.currentStreak < streakTarget) return null;
      if (Date.now() - referral.referred.createdAt.getTime() < minAgeHours * 3_600_000) return null;

      const rewardedCount = await tx.referral.count({ where: { referrerId: referral.referrerId, status: 'REWARDED' } });
      if (rewardedCount >= maxRewards) return null;

      // Atomic claim — if two answers race, only one updateMany sees PENDING.
      const claimed = await tx.referral.updateMany({
        where: { id: referral.id, status: 'PENDING' },
        data: { status: 'REWARDED', rewardedAt: new Date() },
      });
      if (claimed.count !== 1) return null;

      const referrer = await tx.user.update({
        where: { id: referral.referrerId },
        data: { onDemandTokens: { increment: 1 } },
        select: { id: true, onDemandTokens: true },
      });
      return { referrerId: referrer.id, balance: referrer.onDemandTokens };
    });

    if (!reward) return;

    // Delivered through the normal notification pipeline (in-app inbox + push,
    // multi-device, preference-aware). Failure here is non-fatal: the token is
    // already granted.
    await notificationService
      .createAndQueueNotification({
        userId: reward.referrerId,
        type: 'SOCIAL_ACTIVITY',
        title: 'Referral reward! 🎉',
        body: `Someone you invited just hit a ${streakTarget}-answer streak. You earned 1 on-demand token!`,
        data: { kind: 'REFERRAL_REWARD', screen: 'home', newTokenBalance: String(reward.balance) },
        channels: { push: true, email: false },
      })
      .catch((err) => console.error('[referral] Failed to notify referrer:', err));
  } catch (error) {
    console.error('[referral] grantReferralRewardIfEligible failed:', error);
  }
}

export async function getReferralStats(userId: string) {
  const [user, invited, rewarded, maxRewards] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true } }),
    prisma.referral.count({ where: { referrerId: userId } }),
    prisma.referral.count({ where: { referrerId: userId, status: 'REWARDED' } }),
    getSettingNumber('referral_max_rewards_per_user', 10),
  ]);
  return {
    referralCode: user?.referralCode ?? null,
    invitedCount: invited,
    rewardedCount: rewarded,
    pendingCount: invited - rewarded,
    maxRewards,
    streakTarget: await getSettingNumber('referral_streak_target', 3),
    tokensEarned: rewarded,
  };
}
