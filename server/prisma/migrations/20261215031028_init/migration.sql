-- CreateEnum
CREATE TYPE "RoomStatus" AS ENUM ('WAITING', 'IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('WAITING', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "CardCategory" AS ENUM ('TOLLYWOOD_HERO', 'TOLLYWOOD_HEROINE', 'ANIMATED_CHARACTER');

-- CreateEnum
CREATE TYPE "CardStatus" AS ENUM ('IN_PACK', 'ON_BENCH', 'COLLECTED', 'DISCARDED');

-- CreateTable
CREATE TABLE "GameRoom" (
    "id" TEXT NOT NULL,
    "roomCode" TEXT NOT NULL,
    "status" "RoomStatus" NOT NULL DEFAULT 'WAITING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamePlayer" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "playerNumber" INTEGER NOT NULL,
    "playerName" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "socketId" TEXT,
    "connected" BOOLEAN NOT NULL DEFAULT true,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GamePlayer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Card" (
    "id" TEXT NOT NULL,
    "cardCode" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "characterName" TEXT NOT NULL,
    "category" "CardCategory" NOT NULL,
    "tagline" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Card_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameMatch" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "currentTurn" INTEGER NOT NULL DEFAULT 1,
    "turnNumber" INTEGER NOT NULL DEFAULT 1,
    "status" "MatchStatus" NOT NULL DEFAULT 'WAITING',
    "winnerId" TEXT,
    "lastRoundWinnerId" TEXT,
    "lastMatchedCharacterId" TEXT,
    "lastMatchedCharacterName" TEXT,
    "lastMatchedImageUrl" TEXT,
    "lastActionMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerCard" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "collectedByPlayerId" TEXT,
    "cardId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "status" "CardStatus" NOT NULL DEFAULT 'IN_PACK',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameRoom_roomCode_key" ON "GameRoom"("roomCode");

-- CreateIndex
CREATE INDEX "GamePlayer_socketId_idx" ON "GamePlayer"("socketId");

-- CreateIndex
CREATE UNIQUE INDEX "GamePlayer_roomId_playerNumber_key" ON "GamePlayer"("roomId", "playerNumber");

-- CreateIndex
CREATE UNIQUE INDEX "GamePlayer_roomId_sessionToken_key" ON "GamePlayer"("roomId", "sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "Card_cardCode_key" ON "Card"("cardCode");

-- CreateIndex
CREATE INDEX "Card_characterId_idx" ON "Card"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "GameMatch_roomId_key" ON "GameMatch"("roomId");

-- CreateIndex
CREATE INDEX "PlayerCard_matchId_playerId_status_idx" ON "PlayerCard"("matchId", "playerId", "status");

-- CreateIndex
CREATE INDEX "PlayerCard_matchId_collectedByPlayerId_status_idx" ON "PlayerCard"("matchId", "collectedByPlayerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerCard_matchId_playerId_position_key" ON "PlayerCard"("matchId", "playerId", "position");

-- AddForeignKey
ALTER TABLE "GamePlayer" ADD CONSTRAINT "GamePlayer_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "GameRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameMatch" ADD CONSTRAINT "GameMatch_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "GameRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "GameMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "GamePlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_collectedByPlayerId_fkey" FOREIGN KEY ("collectedByPlayerId") REFERENCES "GamePlayer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
