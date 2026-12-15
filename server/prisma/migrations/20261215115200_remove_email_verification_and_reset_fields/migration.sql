-- DropIndex
DROP INDEX "User_passwordResetTokenHash_idx";

-- DropIndex
DROP INDEX "User_verificationTokenHash_idx";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "emailVerified",
DROP COLUMN "lastVerificationSentAt",
DROP COLUMN "passwordResetExpiresAt",
DROP COLUMN "passwordResetTokenHash",
DROP COLUMN "verificationTokenExpiresAt",
DROP COLUMN "verificationTokenHash";
