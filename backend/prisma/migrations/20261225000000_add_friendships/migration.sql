-- Friends list and online presence support.
-- Wrapped in a single DO block so the migration applies atomically.

DO $$
BEGIN
  -- CreateEnum
  CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING', 'ACCEPTED');

  -- CreateTable
  CREATE TABLE "Friendship" (
      "id" TEXT NOT NULL,
      "requesterId" TEXT NOT NULL,
      "addresseeId" TEXT NOT NULL,
      "status" "FriendshipStatus" NOT NULL DEFAULT 'PENDING',
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL,

      CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id")
  );

  -- CreateIndex
  CREATE UNIQUE INDEX "Friendship_requesterId_addresseeId_key" ON "Friendship"("requesterId", "addresseeId");

  -- CreateIndex
  CREATE INDEX "Friendship_requesterId_status_idx" ON "Friendship"("requesterId", "status");

  -- CreateIndex
  CREATE INDEX "Friendship_addresseeId_status_idx" ON "Friendship"("addresseeId", "status");

  -- AddForeignKey
  ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

  -- AddForeignKey
  ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_addresseeId_fkey" FOREIGN KEY ("addresseeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
END $$;
