-- Besharam card-game rooms.
CREATE TABLE "CardRoom" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "phase" TEXT NOT NULL DEFAULT 'lobby',
    "playerCount" INTEGER NOT NULL DEFAULT 0,
    "humanCount" INTEGER NOT NULL DEFAULT 0,
    "state" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CardRoom_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CardRoom_code_key" ON "CardRoom"("code");
CREATE INDEX "CardRoom_isPublic_updatedAt_idx" ON "CardRoom"("isPublic", "updatedAt");
CREATE INDEX "CardRoom_updatedAt_idx" ON "CardRoom"("updatedAt");
