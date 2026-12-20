-- Safe, additive migration: permanent user account codes, wallets, card inventory, stats, and transaction ledger.
-- Zero tables or existing user/game records are dropped or reset.

-- CreateEnum
CREATE TYPE "WalletCurrency" AS ENUM ('COINS', 'DIAMONDS');

-- CreateEnum
CREATE TYPE "WalletTransactionType" AS ENUM (
  'STARTER_REWARD',
  'DAILY_REWARD',
  'MATCH_REWARD',
  'SHOP_PURCHASE',
  'CARD_PURCHASE',
  'ADMIN_ADJUSTMENT'
);

-- CreateSequence for permanent human-readable account IDs (USER_1001, USER_1002, ...)
CREATE SEQUENCE IF NOT EXISTS "user_code_seq" START WITH 1001 INCREMENT BY 1;

-- AlterTable User: add permanent unique userCode without losing existing rows
ALTER TABLE "User" ADD COLUMN "userCode" TEXT;

DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT "id" FROM "User" WHERE "userCode" IS NULL ORDER BY "createdAt" ASC, "id" ASC
  LOOP
    UPDATE "User"
    SET "userCode" = 'USER_' || nextval('"user_code_seq"')
    WHERE "id" = rec."id";
  END LOOP;
END $$;

ALTER TABLE "User" ALTER COLUMN "userCode" SET NOT NULL;
CREATE UNIQUE INDEX "User_userCode_key" ON "User"("userCode");

-- AlterTable GameMatch: prevent duplicate match completion reward payouts
ALTER TABLE "GameMatch" ADD COLUMN "rewardsSettled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable PlayerWallet
CREATE TABLE "PlayerWallet" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "coins" INTEGER NOT NULL DEFAULT 0,
  "diamonds" INTEGER NOT NULL DEFAULT 0,
  "starterCoinsGranted" BOOLEAN NOT NULL DEFAULT false,
  "starterCardsGranted" BOOLEAN NOT NULL DEFAULT false,
  "starterGrantedAt" TIMESTAMP(3),
  "lastDailyRewardAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PlayerWallet_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PlayerWallet_coins_non_negative" CHECK ("coins" >= 0),
  CONSTRAINT "PlayerWallet_diamonds_non_negative" CHECK ("diamonds" >= 0)
);

-- CreateTable UserStats
CREATE TABLE "UserStats" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "gamesPlayed" INTEGER NOT NULL DEFAULT 0,
  "gamesWon" INTEGER NOT NULL DEFAULT 0,
  "gamesLost" INTEGER NOT NULL DEFAULT 0,
  "gamesDrawn" INTEGER NOT NULL DEFAULT 0,
  "roundsWon" INTEGER NOT NULL DEFAULT 0,
  "cardsCollectedTotal" INTEGER NOT NULL DEFAULT 0,
  "cardsLostTotal" INTEGER NOT NULL DEFAULT 0,
  "xp" INTEGER NOT NULL DEFAULT 0,
  "level" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "UserStats_pkey" PRIMARY KEY ("id")
);

-- CreateTable UserCard
CREATE TABLE "UserCard" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "cardId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "UserCard_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UserCard_quantity_non_negative" CHECK ("quantity" >= 0)
);

-- CreateTable WalletTransaction
CREATE TABLE "WalletTransaction" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "WalletTransactionType" NOT NULL,
  "currency" "WalletCurrency" NOT NULL DEFAULT 'COINS',
  "amount" INTEGER NOT NULL,
  "previousBalance" INTEGER NOT NULL,
  "newBalance" INTEGER NOT NULL,
  "description" TEXT NOT NULL,
  "referenceId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "WalletTransaction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WalletTransaction_previousBalance_non_negative" CHECK ("previousBalance" >= 0),
  CONSTRAINT "WalletTransaction_newBalance_non_negative" CHECK ("newBalance" >= 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "PlayerWallet_userId_key" ON "PlayerWallet"("userId");
CREATE UNIQUE INDEX "UserStats_userId_key" ON "UserStats"("userId");
CREATE UNIQUE INDEX "UserCard_userId_cardId_key" ON "UserCard"("userId", "cardId");
CREATE INDEX "UserCard_userId_idx" ON "UserCard"("userId");
CREATE INDEX "UserCard_cardId_idx" ON "UserCard"("cardId");
CREATE INDEX "WalletTransaction_userId_createdAt_idx" ON "WalletTransaction"("userId", "createdAt");
CREATE INDEX "WalletTransaction_userId_type_idx" ON "WalletTransaction"("userId", "type");
CREATE INDEX "WalletTransaction_referenceId_idx" ON "WalletTransaction"("referenceId");

-- AddForeignKey
ALTER TABLE "PlayerWallet" ADD CONSTRAINT "PlayerWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserStats" ADD CONSTRAINT "UserStats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserCard" ADD CONSTRAINT "UserCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserCard" ADD CONSTRAINT "UserCard_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Non-destructive backfill for pre-existing users:
-- Creates empty wallets and stats records without granting starter rewards repeatedly.
INSERT INTO "PlayerWallet" ("id", "userId", "coins", "diamonds", "starterCoinsGranted", "starterCardsGranted", "updatedAt")
SELECT gen_random_uuid()::text, u."id", 0, 0, false, false, CURRENT_TIMESTAMP
FROM "User" u
WHERE NOT EXISTS (SELECT 1 FROM "PlayerWallet" w WHERE w."userId" = u."id");

INSERT INTO "UserStats" ("id", "userId", "updatedAt")
SELECT gen_random_uuid()::text, u."id", CURRENT_TIMESTAMP
FROM "User" u
WHERE NOT EXISTS (SELECT 1 FROM "UserStats" s WHERE s."userId" = u."id");
