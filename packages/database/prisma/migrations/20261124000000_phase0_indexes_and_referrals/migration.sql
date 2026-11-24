-- Phase 0: query indexes + referral program tracking.
-- Review before applying. Written by hand (not generated), then checked against
-- `prisma migrate diff` (see docs/database.md).

-- ── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX "UserDrop_userId_isAnswered_answeredAt_idx" ON "UserDrop"("userId", "isAnswered", "answeredAt");
CREATE INDEX "UserDrop_userId_isViewed_idx" ON "UserDrop"("userId", "isViewed");
CREATE INDEX "UserDrop_userId_expirationTime_idx" ON "UserDrop"("userId", "expirationTime");
CREATE INDEX "UserDrop_userId_createdAt_idx" ON "UserDrop"("userId", "createdAt");
CREATE INDEX "UserDrop_questionId_idx" ON "UserDrop"("questionId");
CREATE INDEX "Question_difficultyLevel_ageRating_idx" ON "Question"("difficultyLevel", "ageRating");
CREATE INDEX "User_referredById_idx" ON "User"("referredById");
CREATE INDEX "User_lastLogin_idx" ON "User"("lastLogin");
CREATE INDEX "User_accountStatus_scheduledDeletionAt_idx" ON "User"("accountStatus", "scheduledDeletionAt");

-- ── Referral code on User ────────────────────────────────────────────────────
ALTER TABLE "User" ADD COLUMN "referralCode" TEXT;

-- Backfill existing users with a stable 10-char code derived from their id.
-- New users get a random 8-char code from the API (see referral-service.ts).
UPDATE "User" SET "referralCode" = upper(substr(md5("id"), 1, 10)) WHERE "referralCode" IS NULL;

CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

-- ── Referral table ───────────────────────────────────────────────────────────
CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'REWARDED');

CREATE TABLE "Referral" (
    "id" TEXT NOT NULL,
    "referrerId" TEXT NOT NULL,
    "referredId" TEXT NOT NULL,
    "status" "ReferralStatus" NOT NULL DEFAULT 'PENDING',
    "rewardedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Referral_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Referral_referredId_key" ON "Referral"("referredId");
CREATE INDEX "Referral_referrerId_status_idx" ON "Referral"("referrerId", "status");

ALTER TABLE "Referral" ADD CONSTRAINT "Referral_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Referral" ADD CONSTRAINT "Referral_referredId_fkey" FOREIGN KEY ("referredId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: existing referred users become PENDING referrals (referredById has no FK,
-- so skip rows whose referrer no longer exists).
INSERT INTO "Referral" ("id", "referrerId", "referredId", "status", "createdAt")
SELECT gen_random_uuid()::text, u."referredById", u."id", 'PENDING', CURRENT_TIMESTAMP
FROM "User" u
WHERE u."referredById" IS NOT NULL
  AND u."referredById" <> u."id"
  AND EXISTS (SELECT 1 FROM "User" r WHERE r."id" = u."referredById");
