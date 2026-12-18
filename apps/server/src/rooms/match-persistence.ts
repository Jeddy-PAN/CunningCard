import { IdentityType, MatchPlayerResult, PlayerSeat } from "@cunning-card/shared";

import { prisma } from "../services/prisma.js";
import type {
  MatchPersistenceGateway,
  PersistMatchInput,
  RuntimePlayer,
} from "./match-room.types.js";

export const prismaMatchPersistence: MatchPersistenceGateway = {
  async findActiveUser(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nickname: true,
        status: true,
      },
    });
  },

  async persistMatchRecord(input: PersistMatchInput) {
    const {
      startedAt,
      endedAt,
      endReason,
      winnerSeat,
      playerA,
      playerB,
      playerAFinalChips,
      playerBFinalChips,
    } = input;

    const registeredSeatUpdates = [playerA, playerB]
      .filter(
        (player): player is RuntimePlayer & { authId: string } =>
          player.identityType === IdentityType.Registered && Boolean(player.authId),
      )
      .map((player) =>
        prisma.userGameStats.upsert({
          where: {
            userId: player.authId,
          },
          create: {
            userId: player.authId,
            totalMatches: 1,
            wins: player.seat === winnerSeat ? 1 : 0,
            losses: player.seat === winnerSeat ? 0 : 1,
            lastCompletedMatchAt: endedAt,
          },
          update: {
            totalMatches: {
              increment: 1,
            },
            wins: {
              increment: player.seat === winnerSeat ? 1 : 0,
            },
            losses: {
              increment: player.seat === winnerSeat ? 0 : 1,
            },
            lastCompletedMatchAt: endedAt,
          },
        }),
      );

    await prisma.$transaction([
      prisma.matchRecord.create({
        data: {
          startedAt,
          endedAt,
          endReason,
          playerAType: playerA.identityType,
          playerAUserId:
            playerA.identityType === IdentityType.Registered ? playerA.authId : null,
          playerAGuestTag:
            playerA.identityType === IdentityType.Guest
              ? playerA.authId ?? playerA.sessionId
              : null,
          playerANickname: playerA.displayName,
          playerAResult:
            winnerSeat === PlayerSeat.A ? MatchPlayerResult.Win : MatchPlayerResult.Loss,
          playerAFinalChips,
          playerBType: playerB.identityType,
          playerBUserId:
            playerB.identityType === IdentityType.Registered ? playerB.authId : null,
          playerBGuestTag:
            playerB.identityType === IdentityType.Guest
              ? playerB.authId ?? playerB.sessionId
              : null,
          playerBNickname: playerB.displayName,
          playerBResult:
            winnerSeat === PlayerSeat.B ? MatchPlayerResult.Win : MatchPlayerResult.Loss,
          playerBFinalChips,
        },
      }),
      ...registeredSeatUpdates,
    ]);
  },
};
