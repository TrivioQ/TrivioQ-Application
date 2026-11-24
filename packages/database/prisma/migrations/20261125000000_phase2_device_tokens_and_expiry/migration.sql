-- Phase 2: multi-device push tokens + subscription expiry history source.
-- Review before applying. Hand-written (not generated).

-- ── SubscriptionSource: expiry downgrades are recorded in UserSubscriptionHistory ──
ALTER TYPE "SubscriptionSource" ADD VALUE 'EXPIRY';

-- ── DeviceToken ──────────────────────────────────────────────────────────────
CREATE TABLE "DeviceToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeviceToken_token_key" ON "DeviceToken"("token");
CREATE INDEX "DeviceToken_userId_idx" ON "DeviceToken"("userId");

ALTER TABLE "DeviceToken" ADD CONSTRAINT "DeviceToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every existing single token becomes a DeviceToken row.
INSERT INTO "DeviceToken" ("id", "userId", "token")
SELECT gen_random_uuid()::text, "id", "devicePushToken"
FROM "User"
WHERE "devicePushToken" IS NOT NULL AND "devicePushToken" <> ''
ON CONFLICT ("token") DO NOTHING;

-- ── Index for the hourly subscription-expiry downgrade cron ──────────────────
CREATE INDEX "User_subscriptionExpiresAt_idx" ON "User"("subscriptionExpiresAt");
