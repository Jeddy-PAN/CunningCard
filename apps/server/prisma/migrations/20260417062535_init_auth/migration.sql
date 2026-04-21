-- CreateEnum
CREATE TYPE "public"."UserStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "public"."MatchEndReason" AS ENUM ('NORMAL', 'DISCONNECT_LOSS', 'QUIT');

-- CreateEnum
CREATE TYPE "public"."MatchPlayerType" AS ENUM ('REGISTERED', 'GUEST');

-- CreateEnum
CREATE TYPE "public"."MatchPlayerResult" AS ENUM ('WIN', 'LOSS');

-- CreateTable
CREATE TABLE "public"."User" (
    "id" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "securityQuestionId" TEXT NOT NULL,
    "securityAnswerHash" TEXT NOT NULL,
    "status" "public"."UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastLoginAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UserGameStats" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "totalMatches" INTEGER NOT NULL DEFAULT 0,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "lastCompletedMatchAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserGameStats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."MatchRecord" (
    "id" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "endReason" "public"."MatchEndReason" NOT NULL,
    "playerAType" "public"."MatchPlayerType" NOT NULL,
    "playerAUserId" TEXT,
    "playerAGuestTag" TEXT,
    "playerANickname" TEXT NOT NULL,
    "playerAResult" "public"."MatchPlayerResult" NOT NULL,
    "playerAFinalChips" INTEGER NOT NULL,
    "playerBType" "public"."MatchPlayerType" NOT NULL,
    "playerBUserId" TEXT,
    "playerBGuestTag" TEXT,
    "playerBNickname" TEXT NOT NULL,
    "playerBResult" "public"."MatchPlayerResult" NOT NULL,
    "playerBFinalChips" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_accountName_key" ON "public"."User"("accountName");

-- CreateIndex
CREATE UNIQUE INDEX "User_nickname_key" ON "public"."User"("nickname");

-- CreateIndex
CREATE UNIQUE INDEX "UserGameStats_userId_key" ON "public"."UserGameStats"("userId");

-- CreateIndex
CREATE INDEX "MatchRecord_startedAt_idx" ON "public"."MatchRecord"("startedAt");

-- CreateIndex
CREATE INDEX "MatchRecord_endedAt_idx" ON "public"."MatchRecord"("endedAt");

-- CreateIndex
CREATE INDEX "MatchRecord_playerAUserId_idx" ON "public"."MatchRecord"("playerAUserId");

-- CreateIndex
CREATE INDEX "MatchRecord_playerBUserId_idx" ON "public"."MatchRecord"("playerBUserId");

-- AddForeignKey
ALTER TABLE "public"."UserGameStats" ADD CONSTRAINT "UserGameStats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."MatchRecord" ADD CONSTRAINT "MatchRecord_playerAUserId_fkey" FOREIGN KEY ("playerAUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."MatchRecord" ADD CONSTRAINT "MatchRecord_playerBUserId_fkey" FOREIGN KEY ("playerBUserId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
