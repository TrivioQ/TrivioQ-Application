import { prisma } from '@trivioq/database';
import { forgetSessionUser } from '../middleware/firebase-auth';

/**
 * Downgrades subscriptions whose expiry date has passed.
 *
 * Only rows WITH an expiry date are touched: a PREMIUM user whose `subscriptionExpiresAt`
 * is null is a permanent (admin-granted) subscription and must never be downgraded here.
 * Each downgrade is guarded by the same condition inside its transaction, so a renewal
 * that lands between the scan and the write is not clobbered, and each is recorded in
 * `UserSubscriptionHistory` with source `EXPIRY`.
 */
export async function runSubscriptionExpiryCron(signal?: AbortSignal): Promise<number> {
  const now = new Date();
  const expired = await prisma.user.findMany({
    where: { subscriptionTier: { in: ['PREMIUM', 'PLUS', 'TRIAL'] }, subscriptionExpiresAt: { not: null, lt: now } },
    select: { id: true, firebaseUid: true },
    take: 1000, // the next hourly run picks up any remainder
  });

  let downgraded = 0;
  for (const user of expired) {
    if (signal?.aborted) throw new Error('TERMINATED_BY_ADMIN');
    try {
      const changed = await prisma.$transaction(async (tx) => {
        const res = await tx.user.updateMany({
          where: { id: user.id, subscriptionTier: { in: ['PREMIUM', 'PLUS', 'TRIAL'] }, subscriptionExpiresAt: { not: null, lt: now } },
          data: { subscriptionTier: 'FREE', subscriptionExpiresAt: null },
        });
        if (res.count === 1) {
          await tx.userSubscriptionHistory.create({ data: { userId: user.id, tier: 'FREE', source: 'EXPIRY', startedAt: now, expiresAt: null } });
        }
        return res.count === 1;
      });
      if (changed) {
        downgraded++;
        await forgetSessionUser(user.firebaseUid);
      }
    } catch (err) {
      console.error(`[subscription-expiry] Failed to downgrade user ${user.id}:`, err);
    }
  }

  console.log(`[subscription-expiry] Downgraded ${downgraded}/${expired.length} expired subscription(s).`);
  return downgraded;
}
