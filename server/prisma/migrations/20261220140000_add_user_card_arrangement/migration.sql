-- Safe additive migration: persistent per-user card arrangement order
CREATE TABLE "UserCardArrangement" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "orderedCardIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "UserCardArrangement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UserCardArrangement_userId_key" ON "UserCardArrangement"("userId");

ALTER TABLE "UserCardArrangement"
  ADD CONSTRAINT "UserCardArrangement_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
