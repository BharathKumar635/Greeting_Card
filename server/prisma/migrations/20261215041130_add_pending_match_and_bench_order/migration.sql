-- AlterEnum
ALTER TYPE "MatchStatus" ADD VALUE 'PENDING_COLLECTION';

-- AlterTable
ALTER TABLE "GameMatch" ADD COLUMN     "pendingActorCardId" TEXT,
ADD COLUMN     "pendingCharacterId" TEXT,
ADD COLUMN     "pendingCharacterName" TEXT,
ADD COLUMN     "pendingImageUrl" TEXT,
ADD COLUMN     "pendingOpponentCardId" TEXT,
ADD COLUMN     "pendingWinnerId" TEXT;

-- AlterTable
ALTER TABLE "PlayerCard" ADD COLUMN     "benchOrder" INTEGER;
