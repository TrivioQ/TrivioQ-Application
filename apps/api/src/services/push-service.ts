import '../lib/firebase-admin';
import * as admin from 'firebase-admin';
import { prisma } from '@trivioq/database';

/**
 * Mobile push (FCM / APNs) delivery with MULTI-DEVICE support.
 *
 * A user can be signed in on several devices; each install registers its own native
 * token as a `DeviceToken` row. `User.devicePushToken` is the legacy single-token column:
 * it is mirrored with the most recently registered token so older app builds and any
 * remaining readers keep working, and it is the fallback when a user has no DeviceToken rows.
 */

const INVALID_TOKEN_CODES = new Set(['messaging/invalid-registration-token', 'messaging/registration-token-not-registered']);

export type PushPayload = Omit<admin.messaging.Message, 'token' | 'topic' | 'condition'>;

/** Register (or re-assign) a device token for a user. A token belongs to exactly one user. */
export async function registerDeviceToken(userId: string, token: string, platform?: string | null): Promise<void> {
  await prisma.$transaction([
    prisma.deviceToken.upsert({
      where: { token },
      create: { userId, token, platform: platform ?? null },
      // Signing in on a device that another account used moves the token to the new user,
      // so the previous account stops receiving pushes on this device.
      update: { userId, platform: platform ?? undefined, lastSeenAt: new Date() },
    }),
    // Keep the legacy column from pointing two users at the same device.
    prisma.user.updateMany({ where: { devicePushToken: token, id: { not: userId } }, data: { devicePushToken: null } }),
    prisma.user.update({ where: { id: userId }, data: { devicePushToken: token } }),
  ]);
}

/** Forget a device token (sign-out, or FCM reported it dead). Only removes it if it belongs to `userId` when given. */
export async function unregisterDeviceToken(token: string, userId?: string): Promise<void> {
  await prisma.deviceToken.deleteMany({ where: { token, ...(userId ? { userId } : {}) } });
  await prisma.user.updateMany({ where: { devicePushToken: token, ...(userId ? { id: userId } : {}) }, data: { devicePushToken: null } });
}

export async function getDeviceTokens(userId: string): Promise<string[]> {
  const rows = await prisma.deviceToken.findMany({ where: { userId }, select: { token: true } });
  if (rows.length > 0) return rows.map((r) => r.token);
  // Fallback for users who registered before DeviceToken existed and have not been backfilled.
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { devicePushToken: true } });
  return user?.devicePushToken ? [user.devicePushToken] : [];
}

export interface PushResult {
  /** Devices the user has registered. */
  attempted: number;
  sent: number;
  /** Tokens FCM reported as dead; they were removed. */
  removed: number;
  /** Failures that may succeed on retry (network, quota...). */
  transientFailures: number;
}

/** Send one message to every device of a user. Never throws; inspect the result. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<PushResult> {
  const tokens = await getDeviceTokens(userId);
  const result: PushResult = { attempted: tokens.length, sent: 0, removed: 0, transientFailures: 0 };

  await Promise.all(
    tokens.map(async (token) => {
      try {
        await admin.messaging().send({ ...payload, token });
        result.sent++;
      } catch (error: any) {
        if (INVALID_TOKEN_CODES.has(error?.code)) {
          result.removed++;
          await unregisterDeviceToken(token).catch((err) => console.error('[push] Failed to remove stale token:', err));
        } else {
          result.transientFailures++;
          console.error(`[push] FCM send failed for user ${userId}:`, error?.code ?? error);
        }
      }
    }),
  );

  return result;
}
