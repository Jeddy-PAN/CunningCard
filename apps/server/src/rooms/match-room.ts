import type { Client } from "colyseus";
import { Room, ServerError } from "colyseus";
import {
  ANTE_AMOUNT,
  BETTING_ACTION_TIMEOUT_SEC,
  DECLARE_TIMEOUT_SEC,
  DeclareType,
  ErrorCode,
  IdentityType,
  INITIAL_CHIPS,
  LastResolutionType,
  MatchEndReason,
  MatchPlayerResult,
  MAX_CHALLENGE_COUNT,
  MIN_RAISE_AMOUNT,
  PlayerActionType,
  PlayerRuntimeStatus,
  PlayerSeat,
  RECONNECT_TIMEOUT_SEC,
  REBUILD_HAND_TIMEOUT_SEC,
  ROOM_RECONNECT_TIMEOUT_SEC,
  RoundPhase,
  SELECT_CARD_TIMEOUT_SEC,
  RoomStatus,
  type DeclarePayload,
  type DeclareAndSelectPayload,
  type GamePrivateState,
  type GameState,
  type InGamePlayerState,
  type RaisePayload,
  type SelectCardPayload,
  type RebuildHandPayload,
  type RoomPlayer,
  type RoomState,
  type ServerEventMap,
} from "@cunning-card/shared";

import { authTokens } from "../modules/auth/auth.tokens.js";
import { MatchRoomState } from "../schemas/match-room-state.js";
import { prisma } from "../services/prisma.js";
import {
  BOT_DISPLAY_NAME,
  decideBotBettingAction,
  decideBotDeclare,
  decideBotRebuildHand,
  decideBotSelectCard,
} from "./ai-opponent.js";
import {
  buildRoomCode,
  calculateEffectiveMaxRaise,
  compareCards,
  createDeck,
  extractCookieValue,
  formatCardText,
  getOpponentSeat,
  inferDeclareType,
  shuffle,
  uniqueSortedIndexes,
} from "./game-rules.js";

type JoinOptions = {
  authId?: string;
  displayName?: string;
  identityType?: IdentityType;
  roomCode?: string;
  withBot?: boolean;
};

type RoomAuthIdentity = {
  authId: string;
  identityType: IdentityType;
  displayName: string;
};

type RoomAuthContext = {
  token?: string;
  headers?: Record<string, string | string[] | undefined>;
};

type DisconnectedSeatEntry = {
  previousStatus: PlayerRuntimeStatus | null;
  secondsLeft: number;
  interval: ReturnType<typeof setInterval> | null;
};

type RuntimePlayer = RoomPlayer & {
  authId: string | null;
};

type ActingContext = {
  actingPlayer: InGamePlayerState;
  opponentPlayer: InGamePlayerState;
  roomPlayer: RoomPlayer;
};

const START_COUNTDOWN_SECONDS = 3;
const ROUND_SETTLE_DELAY_MS = 3000;
const MATCH_FINISH_CLEANUP_DELAY_MS = ROUND_SETTLE_DELAY_MS * 2;

export class MatchRoom extends Room<MatchRoomState> {
  private readonly players = new Map<string, RuntimePlayer>();
  private readonly privateStates = new Map<string, GamePrivateState>();
  private rematchRequestedSeats = new Set<PlayerSeat>();
  private startCountdownTimeout: ReturnType<typeof setTimeout> | null = null;
  private roundTransitionTimeout: ReturnType<typeof setTimeout> | null = null;
  private phaseTimeout: ReturnType<typeof setTimeout> | null = null;
  private phaseCountdownInterval: ReturnType<typeof setInterval> | null = null;
  private readonly disconnectedSeats = new Map<PlayerSeat, DisconnectedSeatEntry>();
  private readonly playerCleanupTimeouts = new Map<PlayerSeat, ReturnType<typeof setTimeout>>();
  private gameState: GameState | null = null;
  private deck: string[] = [];
  private discardPile: string[] = [];
  private equalCheckCount = 0;
  private pendingRoundNextFirstSeat: PlayerSeat | null = null;
  private matchStartedAt: Date | null = null;
  private hasPersistedMatchResult = false;
  private autoAddBotOnJoin = false;
  private matchIncludedBot = false;
  private readonly botTimers = new Set<ReturnType<typeof setTimeout>>();
  private botActionDelayMs = 750;

  onCreate(options: JoinOptions) {
    const state = new MatchRoomState();
    state.roomId = this.roomId;
    state.roomCode = options.roomCode?.trim().toUpperCase() || buildRoomCode(this.roomId);
    state.roomStatus = RoomStatus.Waiting;
    this.autoAddBotOnJoin = Boolean(options.withBot);

    this.setState(state);
    this.maxClients = 2;

    (this.listing as unknown as { roomCode: string }).roomCode = state.roomCode;

    this.onMessage("client:room.sync", (client) => this.handleSync(client));
    this.onMessage("client:room.ready", (client) => this.handleReady(client));
    this.onMessage("client:room.unready", (client) => this.handleUnready(client));
    this.onMessage("client:room.leave", (client) => client.leave());
    this.onMessage("client:room.add_bot", (client) => this.handleAddBot(client));
    this.onMessage("client:room.remove_bot", (client) => this.handleRemoveBot(client));
    this.onMessage("client:game.declare_and_select", (client, payload) =>
      this.handleDeclareAndSelect(client, payload),
    );
    this.onMessage("client:game.declare", (client, payload) =>
      this.handleDeclare(client, payload),
    );
    this.onMessage("client:game.select_card", (client, payload) =>
      this.handleSelectCard(client, payload),
    );
    this.onMessage("client:game.check", (client) => this.handleCheck(client));
    this.onMessage("client:game.call", (client) => this.handleCall(client));
    this.onMessage("client:game.raise", (client, payload) => this.handleRaise(client, payload));
    this.onMessage("client:game.fold", (client) => this.handleFold(client));
    this.onMessage("client:game.challenge", (client) => this.handleChallenge(client));
    this.onMessage("client:game.rebuild_hand", (client, payload) =>
      this.handleRebuildHand(client, payload),
    );
    this.onMessage("client:game.rematch", (client) => this.handleRematch(client));
    this.onMessage("client:game.cancel_rematch", (client) => this.handleCancelRematch(client));

    console.log(`[room:${this.roomId}] created with code ${state.roomCode}`);
  }

  async onAuth(
    _client: Client,
    _options: JoinOptions,
    context: RoomAuthContext,
  ): Promise<RoomAuthIdentity> {
    const cookieToken = extractCookieValue(context?.headers?.cookie, authTokens.cookieName);
    const token = cookieToken ?? context?.token ?? null;
    const payload = authTokens.verify(token);

    if (!payload) {
      throw new ServerError(401, "Unauthorized");
    }

    if (payload.identityType === IdentityType.Guest) {
      return {
        authId: payload.guestId,
        identityType: IdentityType.Guest,
        displayName: payload.nickname,
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        nickname: true,
        status: true,
      },
    });

    if (!user || user.status !== "ACTIVE") {
      throw new ServerError(401, "Unauthorized");
    }

    return {
      authId: user.id,
      identityType: IdentityType.Registered,
      displayName: user.nickname,
    };
  }

  onJoin(client: Client, _options: JoinOptions, auth?: RoomAuthIdentity) {
    if (!auth) {
      this.sendServerError(client, ErrorCode.Unauthorized, "Authentication required.");
      client.leave();
      return;
    }

    const seat = this.getAvailableSeat();
    if (!seat) {
      this.sendServerError(client, ErrorCode.RoomFull, "Room is already full.");
      client.leave();
      return;
    }

    const player: RuntimePlayer = {
      sessionId: client.sessionId,
      seat,
      authId: auth.authId,
      identityType: auth.identityType,
      displayName: auth.displayName,
      isConnected: true,
      isReady: false,
    };

    this.players.set(client.sessionId, player);
    this.syncRoomStatus();
    this.broadcastRoomSnapshot();

    client.send("server:room.joined", {
      roomCode: this.state.roomCode,
      seat,
    } satisfies ServerEventMap["server:room.joined"]);

    this.broadcast(
      "server:room.player_joined",
      {
        seat,
        displayName: player.displayName,
      } satisfies ServerEventMap["server:room.player_joined"],
      { except: client },
    );

    console.log(`[room:${this.roomId}] player joined: ${client.sessionId} (${seat})`);

    if (this.autoAddBotOnJoin && this.players.size === 1 && !this.getBotPlayer()) {
      this.autoAddBotOnJoin = false;
      this.addBotPlayer();
    }
  }

  async onLeave(client: Client, consented?: boolean) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player) {
      return;
    }

    if (consented) {
      if (this.gameState && this.state.roomStatus === RoomStatus.Playing) {
        this.handlePlayerQuit(player);
        console.log(`[room:${this.roomId}] player quit during match: ${client.sessionId}`);
        return;
      }

      this.finalizePlayerLeave(player);
      console.log(`[room:${this.roomId}] player left: ${client.sessionId}`);
      return;
    }

    const wasReady = player.isReady;
    player.isConnected = false;
    player.isReady = false;
    this.clearStartCountdown();
    this.clearRoundTransition();
    this.clearPhaseCountdown();
    this.clearBotTimers();
    const reconnectTimeoutSeconds =
      this.gameState && this.state.roomStatus === RoomStatus.Playing
        ? RECONNECT_TIMEOUT_SEC
        : ROOM_RECONNECT_TIMEOUT_SEC;

    const disconnectedGamePlayer = this.getGamePlayerState(player.seat);
    const previousStatus = disconnectedGamePlayer ? disconnectedGamePlayer.status : null;
    if (disconnectedGamePlayer) {
      disconnectedGamePlayer.status = PlayerRuntimeStatus.Disconnected;
    }

    this.syncRoomStatus();
    this.startReconnectWait(player.seat, reconnectTimeoutSeconds, previousStatus);

    if (wasReady) {
      this.broadcast("server:room.ready_changed", {
        seat: player.seat,
        isReady: false,
      } satisfies ServerEventMap["server:room.ready_changed"]);
    }

    this.broadcast("server:connection.opponent_disconnected", {});
    this.broadcastRoomSnapshot();

    try {
      await this.allowReconnection(client, reconnectTimeoutSeconds);
      this.restorePlayerConnection(player.seat);
      console.log(`[room:${this.roomId}] player reconnected: ${client.sessionId}`);
    } catch {
      this.handleReconnectTimeout(player.seat);
      console.log(`[room:${this.roomId}] player reconnect timed out: ${client.sessionId}`);
    }
  }

  onDispose() {
    this.clearStartCountdown();
    this.clearRoundTransition();
    this.clearPhaseCountdown();
    this.clearBotTimers();
    this.clearAllReconnectCountdowns();
    this.clearAllPlayerCleanupTimeouts();
  }

  private handleSync(client: Client) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player) {
      return;
    }

    client.send("server:room.joined", {
      roomCode: this.state.roomCode,
      seat: player.seat,
    } satisfies ServerEventMap["server:room.joined"]);

    client.send("server:room.snapshot", {
      room: this.serializeRoomState(),
    } satisfies ServerEventMap["server:room.snapshot"]);

    const privateState = this.privateStates.get(client.sessionId);
    if (privateState) {
      this.sendPrivateState(client.sessionId, privateState);
    }
  }

  private handleReady(client: Client) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player) {
      return;
    }

    if (
      this.state.roomStatus !== RoomStatus.Waiting &&
      this.state.roomStatus !== RoomStatus.Readying
    ) {
      this.sendServerError(
        client,
        ErrorCode.InvalidPhase,
        "Cannot change ready state during or after a match.",
      );
      return;
    }

    if (player.isReady) {
      this.sendServerError(client, ErrorCode.AlreadyReady, "Player is already ready.");
      return;
    }

    player.isReady = true;

    this.broadcast("server:room.ready_changed", {
      seat: player.seat,
      isReady: true,
    } satisfies ServerEventMap["server:room.ready_changed"]);

    this.syncRoomStatus();
    this.broadcastRoomSnapshot();
    this.tryStartCountdown();
  }

  private handleUnready(client: Client) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player) {
      return;
    }

    if (
      this.state.roomStatus !== RoomStatus.Waiting &&
      this.state.roomStatus !== RoomStatus.Readying
    ) {
      this.sendServerError(
        client,
        ErrorCode.InvalidPhase,
        "Cannot change ready state during or after a match.",
      );
      return;
    }

    if (!player.isReady) {
      this.sendServerError(client, ErrorCode.NotReady, "Player is not ready.");
      return;
    }

    player.isReady = false;
    this.clearStartCountdown();

    this.broadcast("server:room.ready_changed", {
      seat: player.seat,
      isReady: false,
    } satisfies ServerEventMap["server:room.ready_changed"]);

    this.syncRoomStatus();
    this.broadcastRoomSnapshot();
  }

  private handleAddBot(client: Client) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player) {
      return;
    }

    if (
      (this.state.roomStatus !== RoomStatus.Waiting &&
        this.state.roomStatus !== RoomStatus.Readying) ||
      this.gameState
    ) {
      this.sendServerError(
        client,
        ErrorCode.InvalidPhase,
        "Cannot add AI opponent during or after a match.",
      );
      return;
    }

    if (this.getBotPlayer() || this.players.size >= 2) {
      this.sendServerError(client, ErrorCode.RoomFull, "Room is already full.");
      return;
    }

    this.addBotPlayer();
  }

  private handleRemoveBot(client: Client) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player) {
      return;
    }

    if (
      (this.state.roomStatus !== RoomStatus.Waiting &&
        this.state.roomStatus !== RoomStatus.Readying) ||
      this.gameState
    ) {
      this.sendServerError(
        client,
        ErrorCode.InvalidPhase,
        "Cannot remove AI opponent during or after a match.",
      );
      return;
    }

    const bot = this.getBotPlayer();
    if (!bot) {
      this.sendServerError(client, ErrorCode.InvalidPhase, "No AI opponent is in the room.");
      return;
    }

    this.clearStartCountdown();
    this.clearBotTimers();
    this.players.delete(bot.sessionId);
    this.privateStates.delete(bot.sessionId);

    for (const remaining of this.players.values()) {
      if (remaining.isReady) {
        remaining.isReady = false;
        this.broadcast("server:room.ready_changed", {
          seat: remaining.seat,
          isReady: false,
        } satisfies ServerEventMap["server:room.ready_changed"]);
      }
    }

    void this.unlock();
    this.syncRoomStatus();
    this.broadcast("server:room.player_left", {
      seat: bot.seat,
      displayName: bot.displayName,
    } satisfies ServerEventMap["server:room.player_left"]);
    this.broadcastRoomSnapshot();
  }

  private addBotPlayer() {
    const seat = this.getAvailableSeat();
    if (!seat || this.getBotPlayer()) {
      return;
    }

    const botPlayer: RuntimePlayer = {
      sessionId: `bot-seat-${seat}`,
      seat,
      authId: null,
      identityType: IdentityType.Guest,
      displayName: BOT_DISPLAY_NAME,
      isConnected: true,
      isReady: true,
      isBot: true,
    };

    this.players.set(botPlayer.sessionId, botPlayer);
    void this.lock();
    this.syncRoomStatus();
    this.broadcastRoomSnapshot();
    this.broadcast("server:room.player_joined", {
      seat,
      displayName: botPlayer.displayName,
    } satisfies ServerEventMap["server:room.player_joined"]);
    this.tryStartCountdown();
  }

  private handleDeclareAndSelect(client: Client, payload: DeclareAndSelectPayload) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player || !this.gameState) {
      return;
    }

    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    if (this.gameState.phase !== RoundPhase.Declare && this.gameState.phase !== RoundPhase.Select) {
      this.sendServerError(client, ErrorCode.InvalidPhase, "Current phase does not accept declare.");
      return;
    }

    if (this.gameState.phase === RoundPhase.Declare) {
      this.handleDeclare(client, { declareType: payload.declareType });
      return;
    }

    if (this.gameState.phase === RoundPhase.Select) {
      this.handleSelectCard(client, { selectedCardIndex: payload.selectedCardIndex });
    }
  }

  private handleDeclare(client: Client, payload: DeclarePayload) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player || !this.gameState) {
      return;
    }

    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    if (this.gameState.phase !== RoundPhase.Declare) {
      this.sendServerError(client, ErrorCode.InvalidPhase, "Current phase does not accept declare.");
      return;
    }

    if (!Object.values(DeclareType).includes(payload.declareType)) {
      this.sendServerError(client, ErrorCode.DeclareRequired, "Declare type is required.");
      return;
    }

    const gamePlayer = this.getGamePlayerState(player.seat);
    if (gamePlayer?.declaredType) {
      this.sendServerError(client, ErrorCode.CardAlreadyLocked, "Declare type is already submitted.");
      return;
    }

    this.applyDeclare(player.seat, payload.declareType);
  }

  private handleSelectCard(client: Client, payload: SelectCardPayload) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player || !this.gameState) {
      return;
    }

    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    if (this.gameState.phase !== RoundPhase.Select) {
      this.sendServerError(client, ErrorCode.InvalidPhase, "Current phase does not accept card selection.");
      return;
    }

    const gamePlayer = this.getGamePlayerState(player.seat);
    if (!gamePlayer?.declaredType) {
      this.sendServerError(client, ErrorCode.DeclareRequired, "Declare type is required before selecting card.");
      return;
    }

    if (payload.selectedCardIndex !== 0 && payload.selectedCardIndex !== 1) {
      this.sendServerError(client, ErrorCode.CardAlreadyLocked, "Selected card index is invalid.");
      return;
    }

    const privateState = this.privateStates.get(client.sessionId) ?? null;
    if (!privateState || !privateState.handCards[payload.selectedCardIndex]) {
      this.sendServerError(client, ErrorCode.CardAlreadyLocked, "Selected card does not exist.");
      return;
    }

    if (gamePlayer.selectedCardLocked || privateState.selectedCardIndex !== null) {
      this.sendServerError(client, ErrorCode.CardAlreadyLocked, "Selected card is already submitted.");
      return;
    }

    this.applySelectCard(player.seat, payload.selectedCardIndex);
  }

  private handleCheck(client: Client) {
    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    const context = this.getActingContext(client);
    if (!context) {
      return;
    }

    if (context.actingPlayer.currentBet !== context.opponentPlayer.currentBet) {
      this.sendServerError(client, ErrorCode.InvalidBetAmount, "Check is only allowed on equal bets.");
      return;
    }

    this.applyCheck(context);
  }

  private handleCall(client: Client) {
    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    const context = this.getActingContext(client);
    if (!context) {
      return;
    }

    const diff = context.opponentPlayer.currentBet - context.actingPlayer.currentBet;

    if (diff <= 0) {
      this.sendServerError(client, ErrorCode.InvalidBetAmount, "Call is only allowed when behind.");
      return;
    }

    if (context.actingPlayer.chips <= 0) {
      this.sendServerError(client, ErrorCode.InsufficientChips, "No chips left to call.");
      return;
    }

    this.applyCall(context);
  }

  private handleRaise(client: Client, payload: RaisePayload) {
    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    const context = this.getActingContext(client);
    if (!context) {
      return;
    }

    const raiseAmount = payload.amount;
    const effectiveMaxRaise = calculateEffectiveMaxRaise(
      context.actingPlayer.chips,
      context.actingPlayer.currentBet,
      context.opponentPlayer.chips,
      context.opponentPlayer.currentBet,
    );

    if (!Number.isInteger(raiseAmount) || raiseAmount < MIN_RAISE_AMOUNT) {
      this.sendServerError(client, ErrorCode.InvalidBetAmount, "Raise amount must be a positive integer.");
      return;
    }

    if (effectiveMaxRaise < MIN_RAISE_AMOUNT || raiseAmount > effectiveMaxRaise) {
      this.sendServerError(
        client,
        ErrorCode.InsufficientChips,
        "Raise amount exceeds effective chip limit.",
      );
      return;
    }

    this.applyRaise(context, raiseAmount);
  }

  private handleFold(client: Client) {
    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    const context = this.getActingContext(client);
    if (!context) {
      return;
    }

    this.applyFold(context);
  }

  private handleChallenge(client: Client) {
    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    const context = this.getActingContext(client);
    if (!context || !this.gameState) {
      return;
    }

    this.executeChallenge(context, client);
  }

  private executeChallenge(context: ActingContext, client?: Client) {
    if (!this.gameState) {
      return;
    }

    const { actingPlayer, opponentPlayer } = context;

    if (actingPlayer.challengeCountLeft <= 0) {
      if (client) {
        this.sendServerError(client, ErrorCode.ChallengeNotAllowed, "No challenge chances left.");
      }
      return;
    }

    const diff = opponentPlayer.currentBet - actingPlayer.currentBet;
    if (diff > 0) {
      if (!this.canAfford(actingPlayer, diff)) {
        if (client) {
          this.sendServerError(
            client,
            ErrorCode.InsufficientChips,
            "Not enough chips to call before challenge.",
          );
        }
        return;
      }

      this.applyBet(actingPlayer, diff);
      this.broadcastActionApplied(actingPlayer.seat, PlayerActionType.Call, diff);
    }

    this.clearPhaseCountdown();
    this.gameState.phase = RoundPhase.ChallengeResolving;
    this.gameState.currentTurnSeat = null;
    this.gameState.countdown = 0;
    actingPlayer.status = PlayerRuntimeStatus.Challenging;
    opponentPlayer.status = PlayerRuntimeStatus.Waiting;

    this.broadcast("server:game.challenge_started", {});

    const opponentPrivateState = this.getPrivateStateBySeat(opponentPlayer.seat);
    if (!opponentPrivateState || !opponentPlayer.declaredType) {
      if (client) {
        this.sendServerError(client, ErrorCode.ChallengeNotAllowed, "Challenge target is invalid.");
      }
      return;
    }

    const revealedHandCards = [...opponentPrivateState.handCards];
    const declaredType = opponentPlayer.declaredType;
    const actualDeclareType = inferDeclareType(revealedHandCards);
    const isDeclareTrue = actualDeclareType === declaredType;
    const extraPenalty = Math.min(actingPlayer.currentBet, opponentPlayer.chips);

    this.gameState.revealedChallengeHand = {
      challengerSeat: actingPlayer.seat,
      targetSeat: opponentPlayer.seat,
      declaredType,
      actualDeclareType,
      handCards: revealedHandCards,
      isSuccess: !isDeclareTrue,
    };

    if (isDeclareTrue) {
      actingPlayer.challengeCountLeft -= 1;
      this.awardPotToSeat(opponentPlayer.seat);
      this.discardAllCardsForSeat(opponentPlayer.seat);
      this.prepareRebuildSelectionForSeat(opponentPlayer.seat);
      this.discardSelectedCardForSeat(actingPlayer.seat);

      this.broadcast("server:game.challenge_result", {
        result: "FAIL",
        challengerId: actingPlayer.seat,
        targetId: opponentPlayer.seat,
        declaredType,
        actualDeclareType,
        revealedHandCards,
      } satisfies ServerEventMap["server:game.challenge_result"]);

      this.finishRound(
        LastResolutionType.ChallengeFail,
        `${actingPlayer.seat} 号位质疑失败，${opponentPlayer.seat} 号位赢得本回合底池，并将在下回合从 4 张牌中保留 2 张。`,
        actingPlayer.seat,
      );
      return;
    }

    this.awardPotToSeat(actingPlayer.seat);
    this.transferChips(opponentPlayer.seat, actingPlayer.seat, extraPenalty);
    this.discardAllCardsForSeat(opponentPlayer.seat);
    this.discardSelectedCardForSeat(actingPlayer.seat);

    this.broadcast("server:game.challenge_result", {
      result: "SUCCESS",
      challengerId: actingPlayer.seat,
      targetId: opponentPlayer.seat,
      declaredType,
      actualDeclareType,
      revealedHandCards,
    } satisfies ServerEventMap["server:game.challenge_result"]);

    this.finishRound(
      LastResolutionType.ChallengeSuccess,
      `${actingPlayer.seat} 号位质疑成功，${opponentPlayer.seat} 号位被识破并额外赔付 ${extraPenalty}。`,
      opponentPlayer.seat,
    );
  }

  private handleRebuildHand(client: Client, payload: RebuildHandPayload) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player || !this.gameState) {
      return;
    }

    if (this.rejectIfReconnectPending(client)) {
      return;
    }

    if (this.gameState.phase !== RoundPhase.Dealing) {
      this.sendServerError(client, ErrorCode.InvalidPhase, "Current phase does not accept hand rebuild.");
      return;
    }

    if (this.gameState.currentTurnSeat !== player.seat) {
      this.sendServerError(client, ErrorCode.NotYourTurn, "It is not your turn.");
      return;
    }

    const privateState = this.privateStates.get(client.sessionId) ?? null;
    if (!privateState || !privateState.isAwaitingHandRebuild) {
      this.sendServerError(client, ErrorCode.InvalidPhase, "No rebuild hand step is pending.");
      return;
    }

    const selectedIndexes = uniqueSortedIndexes(payload.selectedIndexes);
    if (
      selectedIndexes.length !== privateState.rebuildKeepCount ||
      selectedIndexes.some(
        (index) => index < 0 || index >= privateState.rebuildSelectableCards.length,
      )
    ) {
      this.sendServerError(client, ErrorCode.CardAlreadyLocked, "Rebuild hand selection is invalid.");
      return;
    }

    this.resolveRebuildSelection(player.seat, selectedIndexes);
    this.advanceAfterRebuildSelection();
  }

  private handleRematch(client: Client) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player || !this.gameState) {
      return;
    }

    if (this.gameState.phase !== RoundPhase.MatchFinished) {
      this.sendServerError(client, ErrorCode.RematchNotAllowed, "Rematch is only allowed after match finished.");
      return;
    }

    this.rematchRequestedSeats.add(player.seat);
    this.broadcastRematchState();

    if (this.rematchRequestedSeats.size < 2) {
      this.broadcast("server:game.rematch_waiting", {});
      const bot = this.getBotPlayer();
      if (bot && !this.rematchRequestedSeats.has(bot.seat)) {
        this.scheduleBotAction(this.botActionDelayMs, () => {
          if (
            !this.gameState ||
            this.gameState.phase !== RoundPhase.MatchFinished ||
            this.rematchRequestedSeats.size !== 1 ||
            this.getBotPlayer()?.seat !== bot.seat ||
            this.rematchRequestedSeats.has(bot.seat)
          ) {
            return;
          }

          this.rematchRequestedSeats.add(bot.seat);
          this.broadcast("server:game.rematch_confirmed", {});
          this.startRematch();
        });
      }
      return;
    }

    this.broadcast("server:game.rematch_confirmed", {});
    this.startRematch();
  }

  private handleCancelRematch(client: Client) {
    const player = this.getPlayerBySessionId(client.sessionId);
    if (!player || !this.gameState) {
      return;
    }

    this.rematchRequestedSeats.delete(player.seat);
    this.broadcastRematchState();
  }

  private tryStartCountdown() {
    if (this.startCountdownTimeout || this.players.size !== 2) {
      return;
    }

    if (!Array.from(this.players.values()).every((player) => player.isReady && player.isConnected)) {
      return;
    }

    this.state.roomStatus = RoomStatus.Readying;
    this.broadcast("server:room.starting", {
      countdown: START_COUNTDOWN_SECONDS,
    } satisfies ServerEventMap["server:room.starting"]);

    this.startCountdownTimeout = setTimeout(() => {
      this.startCountdownTimeout = null;

      if (!Array.from(this.players.values()).every((player) => player.isReady && player.isConnected)) {
        this.syncRoomStatus();
        this.broadcastRoomSnapshot();
        return;
      }

      this.state.roomStatus = RoomStatus.Playing;
      this.initializeMatch();
      void this.lock();
      this.broadcastRoomSnapshot();
    }, START_COUNTDOWN_SECONDS * 1000);
  }

  private clearStartCountdown() {
    if (!this.startCountdownTimeout) {
      return;
    }

    clearTimeout(this.startCountdownTimeout);
    this.startCountdownTimeout = null;
  }

  private clearRoundTransition() {
    if (!this.roundTransitionTimeout) {
      return;
    }

    clearTimeout(this.roundTransitionTimeout);
    this.roundTransitionTimeout = null;
  }

  private clearPhaseCountdown() {
    if (this.phaseTimeout) {
      clearTimeout(this.phaseTimeout);
      this.phaseTimeout = null;
    }

    if (this.phaseCountdownInterval) {
      clearInterval(this.phaseCountdownInterval);
      this.phaseCountdownInterval = null;
    }
  }

  private clearReconnectCountdownForSeat(seat: PlayerSeat) {
    const entry = this.disconnectedSeats.get(seat);
    if (!entry) {
      return null;
    }

    if (entry.interval) {
      clearInterval(entry.interval);
    }

    this.disconnectedSeats.delete(seat);
    return entry;
  }

  private clearAllReconnectCountdowns() {
    for (const entry of this.disconnectedSeats.values()) {
      if (entry.interval) {
        clearInterval(entry.interval);
      }
    }

    this.disconnectedSeats.clear();
  }

  private clearPlayerCleanupTimeout(seat: PlayerSeat) {
    const timer = this.playerCleanupTimeouts.get(seat);
    if (!timer) {
      return;
    }

    clearTimeout(timer);
    this.playerCleanupTimeouts.delete(seat);
  }

  private clearAllPlayerCleanupTimeouts() {
    for (const timer of this.playerCleanupTimeouts.values()) {
      clearTimeout(timer);
    }

    this.playerCleanupTimeouts.clear();
  }

  private startReconnectWait(
    seat: PlayerSeat,
    timeoutSeconds: number,
    previousStatus: PlayerRuntimeStatus | null,
  ) {
    this.clearReconnectCountdownForSeat(seat);

    if (this.gameState) {
      this.gameState.countdown = 0;
    }

    const entry: DisconnectedSeatEntry = {
      previousStatus,
      secondsLeft: timeoutSeconds,
      interval: null,
    };
    this.disconnectedSeats.set(seat, entry);

    this.broadcast("server:connection.reconnect_countdown", {
      secondsLeft: entry.secondsLeft,
    } satisfies ServerEventMap["server:connection.reconnect_countdown"]);

    entry.interval = setInterval(() => {
      entry.secondsLeft -= 1;

      if (entry.secondsLeft <= 0) {
        if (entry.interval) {
          clearInterval(entry.interval);
          entry.interval = null;
        }
        return;
      }

      this.broadcast("server:connection.reconnect_countdown", {
        secondsLeft: entry.secondsLeft,
      } satisfies ServerEventMap["server:connection.reconnect_countdown"]);
    }, 1000);
  }

  private startPhaseCountdown(seconds: number, onExpire: () => void) {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();
    let remainingSeconds = seconds;
    this.gameState.countdown = remainingSeconds;
    this.broadcastRoomSnapshot();

    this.phaseCountdownInterval = setInterval(() => {
      if (!this.gameState) {
        this.clearPhaseCountdown();
        return;
      }

      remainingSeconds -= 1;
      this.gameState.countdown = Math.max(remainingSeconds, 0);
      this.broadcastRoomSnapshot();
    }, 1000);

    this.phaseTimeout = setTimeout(() => {
      this.clearPhaseCountdown();

      if (!this.gameState) {
        return;
      }

      this.gameState.countdown = 0;
      this.broadcastRoomSnapshot();
      onExpire();
    }, seconds * 1000);
  }

  private syncRoomStatus() {
    if (this.state.roomStatus === RoomStatus.Finished) {
      return;
    }

    if (this.state.roomStatus === RoomStatus.Playing && this.players.size === 2) {
      return;
    }

    const connectedPlayers = Array.from(this.players.values()).filter((player) => player.isConnected);

    if (connectedPlayers.length < 2) {
      this.state.roomStatus = RoomStatus.Waiting;
      return;
    }

    this.state.roomStatus = RoomStatus.Readying;
  }

  private initializeMatch() {
    const seatedPlayers = Array.from(this.players.values()).sort((left, right) =>
      left.seat.localeCompare(right.seat),
    );

    if (seatedPlayers.length !== 2) {
      return;
    }

    this.deck = createDeck();
    this.discardPile = [];
    this.equalCheckCount = 0;
    this.rematchRequestedSeats.clear();
    this.pendingRoundNextFirstSeat = null;
    this.matchStartedAt = new Date();
    this.hasPersistedMatchResult = false;
    this.matchIncludedBot = this.hasBotPlayer();
    this.clearBotTimers();
    this.privateStates.clear();

    const firstSeatThisRound = Math.random() > 0.5 ? PlayerSeat.A : PlayerSeat.B;

    this.gameState = {
      matchId: this.roomId,
      roundNumber: 0,
      phase: RoundPhase.Dealing,
      currentTurnSeat: null,
      firstSeatThisRound,
      pot: 0,
      countdown: 0,
      discardCount: 0,
      discardCards: [],
      players: seatedPlayers.map((player) => ({
        seat: player.seat,
        chips: INITIAL_CHIPS,
        challengeCountLeft: MAX_CHALLENGE_COUNT,
        declaredType: null,
        selectedCardLocked: false,
        currentBet: 0,
        handCount: 0,
        status: PlayerRuntimeStatus.Waiting,
      })),
      revealedSelectedCards: {
        A: null,
        B: null,
      },
      revealedChallengeHand: null,
      lastResolution: null,
    };

    seatedPlayers.forEach((player) => {
      this.privateStates.set(player.sessionId, this.createEmptyPrivateState());
    });

    this.prepareNextRound(firstSeatThisRound);
  }

  private createEmptyPrivateState(): GamePrivateState {
    return {
      handCards: [],
      submittedDeclareType: null,
      selectedCardIndex: null,
      rebuildSelectableCards: [],
      rebuildKeepCount: 0,
      isAwaitingHandRebuild: false,
    };
  }

  private prepareNextRound(firstSeatThisRound: PlayerSeat) {
    if (!this.gameState) {
      return;
    }

    this.equalCheckCount = 0;
    this.pendingRoundNextFirstSeat = null;
    this.state.roomStatus = RoomStatus.Playing;
    this.gameState.phase = RoundPhase.Dealing;
    this.gameState.currentTurnSeat = null;
    this.gameState.firstSeatThisRound = firstSeatThisRound;
    this.gameState.pot = 0;
    this.gameState.countdown = 0;
    this.gameState.revealedSelectedCards = {
      A: null,
      B: null,
    };
    this.gameState.revealedChallengeHand = null;
    this.gameState.lastResolution = null;
    this.gameState.discardCount = this.discardPile.length;
    this.gameState.discardCards = [...this.discardPile];

    const pendingRebuildSeat = this.findPendingRebuildSeat();
    if (pendingRebuildSeat) {
      this.gameState.currentTurnSeat = pendingRebuildSeat;
      this.broadcastPrivateStates();
      this.broadcastRoomSnapshot();
      this.startPhaseCountdown(REBUILD_HAND_TIMEOUT_SEC, () => {
        this.autoResolvePendingRebuild();
      });
      this.scheduleBotTurnIfNeeded();
      return;
    }

    this.startActiveRound(firstSeatThisRound);
  }

  private startActiveRound(firstSeatThisRound: PlayerSeat) {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();
    this.pendingRoundNextFirstSeat = null;
    this.equalCheckCount = 0;
    this.gameState.roundNumber += 1;
    this.gameState.phase = RoundPhase.Declare;
    this.gameState.currentTurnSeat = null;
    this.gameState.firstSeatThisRound = firstSeatThisRound;
    this.gameState.pot = 0;
    this.gameState.revealedSelectedCards = {
      A: null,
      B: null,
    };
    this.gameState.revealedChallengeHand = null;
    this.gameState.lastResolution = null;
    this.gameState.discardCount = this.discardPile.length;
    this.gameState.discardCards = [...this.discardPile];

    for (const player of this.gameState.players) {
      const privateState = this.getPrivateStateBySeat(player.seat);
      if (!privateState) {
        continue;
      }

      privateState.submittedDeclareType = null;
      privateState.selectedCardIndex = null;
      privateState.rebuildSelectableCards = [];
      privateState.rebuildKeepCount = 0;
      privateState.isAwaitingHandRebuild = false;
      this.refillHandToTwo(privateState);

      player.currentBet = 0;
      player.declaredType = null;
      player.selectedCardLocked = false;
      player.handCount = privateState.handCards.length;
      player.status = PlayerRuntimeStatus.Waiting;
    }

    for (const player of this.gameState.players) {
      const anteCost = Math.min(ANTE_AMOUNT, player.chips);
      player.chips -= anteCost;
      player.currentBet = anteCost;
      this.gameState.pot += anteCost;
    }

    this.broadcastPrivateStates();
    this.broadcastRoomSnapshot();
    this.broadcast("server:game.round_started", {});
    this.broadcast("server:game.declare_phase_started", {});
    this.startPhaseCountdown(DECLARE_TIMEOUT_SEC, () => {
      this.autoResolveDeclareSelections();
    });
    this.scheduleBotTurnIfNeeded();
  }

  private refillHandToTwo(privateState: GamePrivateState) {
    while (privateState.handCards.length < 2) {
      const nextCard = this.drawCard();
      if (!nextCard) {
        break;
      }

      privateState.handCards.push(nextCard);
    }
  }

  private drawCard() {
    if (this.deck.length === 0 && this.discardPile.length > 0) {
      this.deck = shuffle(this.discardPile);
      this.discardPile = [];
    }

    return this.deck.shift() ?? null;
  }

  private broadcastPrivateStates() {
    for (const [sessionId, privateState] of this.privateStates.entries()) {
      this.sendPrivateState(sessionId, privateState);
    }
  }

  private sendPrivateState(sessionId: string, privateState: GamePrivateState) {
    const client = this.clients.find((item) => item.sessionId === sessionId);
    if (!client) {
      return;
    }

    client.send("server:game.private_state", {
      privateState: {
        ...privateState,
        handCards: [...privateState.handCards],
        rebuildSelectableCards: [...privateState.rebuildSelectableCards],
      },
    } satisfies ServerEventMap["server:game.private_state"]);
  }

  private applyDeclare(seat: PlayerSeat, declareType: DeclareType) {
    const player = this.getGamePlayerState(seat);
    const privateState = this.getPrivateStateBySeat(seat);
    if (!player || !privateState || !this.gameState) {
      return;
    }

    if (player.declaredType) {
      return;
    }

    player.declaredType = declareType;
    player.status = PlayerRuntimeStatus.Declared;

    privateState.submittedDeclareType = declareType;

    const roomPlayer = this.getPlayerBySeat(seat);
    if (roomPlayer) {
      this.sendPrivateState(roomPlayer.sessionId, privateState);
    }

    this.broadcast("server:game.player_declared", {
      seat,
      declareType,
    } satisfies ServerEventMap["server:game.player_declared"]);

    if (this.gameState.players.every((item) => item.declaredType !== null)) {
      this.startSelectPhase();
      return;
    }

    this.broadcastRoomSnapshot();
  }

  private autoResolveDeclareSelections() {
    if (!this.gameState || this.gameState.phase !== RoundPhase.Declare) {
      return;
    }

    for (const player of this.gameState.players) {
      const privateState = this.getPrivateStateBySeat(player.seat);
      if (!privateState || player.declaredType !== null) {
        continue;
      }

      const trueDeclareType = inferDeclareType(privateState.handCards);
      const shouldTellTruth = Math.random() < 0.6;
      const declareType = shouldTellTruth
        ? trueDeclareType
        : ([DeclareType.DoubleHigh, DeclareType.Mixed, DeclareType.DoubleLow].filter(
            (item) => item !== trueDeclareType,
          )[Math.floor(Math.random() * 2)] ?? trueDeclareType);
      this.applyDeclare(player.seat, declareType);
    }
  }

  private startSelectPhase() {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();
    this.gameState.phase = RoundPhase.Select;
    this.gameState.countdown = 0;
    this.broadcastRoomSnapshot();
    this.broadcast("server:game.select_phase_started", {});
    this.startPhaseCountdown(SELECT_CARD_TIMEOUT_SEC, () => {
      this.autoResolveCardSelections();
    });
    this.scheduleBotTurnIfNeeded();
  }

  private applySelectCard(seat: PlayerSeat, selectedCardIndex: 0 | 1) {
    const player = this.getGamePlayerState(seat);
    const privateState = this.getPrivateStateBySeat(seat);
    if (!player || !privateState || !this.gameState) {
      return;
    }

    if (player.selectedCardLocked || privateState.selectedCardIndex !== null) {
      return;
    }

    player.selectedCardLocked = true;
    privateState.selectedCardIndex = selectedCardIndex;

    const roomPlayer = this.getPlayerBySeat(seat);
    if (roomPlayer) {
      this.sendPrivateState(roomPlayer.sessionId, privateState);
    }

    this.broadcast("server:game.player_selected", {
      seat,
    } satisfies ServerEventMap["server:game.player_selected"]);

    if (this.gameState.players.every((item) => item.selectedCardLocked)) {
      this.startBettingPhase();
      return;
    }

    this.broadcastRoomSnapshot();
  }

  private autoResolveCardSelections() {
    if (!this.gameState || this.gameState.phase !== RoundPhase.Select) {
      return;
    }

    for (const player of this.gameState.players) {
      const privateState = this.getPrivateStateBySeat(player.seat);
      if (!privateState || privateState.selectedCardIndex !== null) {
        continue;
      }

      const selectedCardIndex = (Math.random() > 0.5 ? 1 : 0) as 0 | 1;
      this.applySelectCard(player.seat, selectedCardIndex);
    }
  }

  private startBettingPhase() {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();
    this.equalCheckCount = 0;
    this.gameState.phase = RoundPhase.Betting;
    this.gameState.countdown = 0;
    this.setCurrentTurn(this.gameState.firstSeatThisRound);
    this.broadcast("server:game.betting_started", {});
    this.startBettingTurnCountdown();
    this.scheduleBotTurnIfNeeded();
  }

  private startBettingTurnCountdown() {
    this.startPhaseCountdown(BETTING_ACTION_TIMEOUT_SEC, () => {
      this.resolveBettingTimeout();
    });
  }

  private resolveBettingTimeout() {
    if (!this.gameState || this.gameState.phase !== RoundPhase.Betting || !this.gameState.currentTurnSeat) {
      return;
    }

    const seat = this.gameState.currentTurnSeat;
    const roomPlayer = this.getPlayerBySeat(seat);
    if (!roomPlayer) {
      return;
    }

    const context = this.getActingContextBySeat(seat);
    if (!context) {
      return;
    }

    if (context.actingPlayer.currentBet === context.opponentPlayer.currentBet) {
      this.applyCheck(context);
      return;
    }

    this.applyFold(context);
  }

  private applyCheck(context: ActingContext) {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();
    this.broadcastActionApplied(context.actingPlayer.seat, PlayerActionType.Check);

    if (this.equalCheckCount >= 1) {
      this.resolveReveal();
      return;
    }

    this.equalCheckCount = 1;
    context.actingPlayer.status = PlayerRuntimeStatus.Checked;
    context.opponentPlayer.status = PlayerRuntimeStatus.Acting;
    this.gameState.currentTurnSeat = context.opponentPlayer.seat;
    this.broadcastRoomSnapshot();
    this.startBettingTurnCountdown();
    this.scheduleBotTurnIfNeeded();
  }

  private applyCall(context: ActingContext) {
    if (!this.gameState) {
      return;
    }

    const diff = context.opponentPlayer.currentBet - context.actingPlayer.currentBet;

    if (diff <= 0) {
      return;
    }

    this.clearPhaseCountdown();
    const callAmount = Math.min(diff, context.actingPlayer.chips);
    this.applyBet(context.actingPlayer, callAmount);
    context.actingPlayer.status = PlayerRuntimeStatus.Called;
    this.broadcastActionApplied(context.actingPlayer.seat, PlayerActionType.Call, callAmount);

    if (callAmount < diff) {
      const excess = diff - callAmount;
      context.opponentPlayer.chips += excess;
      context.opponentPlayer.currentBet -= excess;
      this.gameState.pot = Math.max(0, this.gameState.pot - excess);
    }

    context.opponentPlayer.status = PlayerRuntimeStatus.Waiting;
    this.resolveReveal();
  }

  private applyRaise(context: ActingContext, raiseAmount: number) {
    const diff = Math.max(0, context.opponentPlayer.currentBet - context.actingPlayer.currentBet);

    this.clearPhaseCountdown();
    this.applyBet(context.actingPlayer, diff + raiseAmount);
    context.actingPlayer.status = PlayerRuntimeStatus.Raised;
    this.equalCheckCount = 0;
    this.setCurrentTurn(context.opponentPlayer.seat);
    this.broadcastActionApplied(context.actingPlayer.seat, PlayerActionType.Raise, raiseAmount);
    this.broadcastRoomSnapshot();
    this.startBettingTurnCountdown();
    this.scheduleBotTurnIfNeeded();
  }

  private applyFold(context: ActingContext) {
    context.actingPlayer.status = PlayerRuntimeStatus.Folded;
    this.clearPhaseCountdown();
    this.broadcastActionApplied(context.actingPlayer.seat, PlayerActionType.Fold);
    this.discardSelectedCardsForAll();
    this.awardPotToSeat(context.opponentPlayer.seat);

    this.finishRound(
      LastResolutionType.FoldWin,
      `${context.opponentPlayer.seat} 号位因对手弃牌获得本回合底池。`,
      context.actingPlayer.seat,
    );
  }

  private resolveReveal() {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();
    this.gameState.phase = RoundPhase.Revealing;
    this.gameState.currentTurnSeat = null;
    this.gameState.countdown = 0;
    this.broadcast("server:game.reveal_started", {});

    const seatAState = this.getGamePlayerState(PlayerSeat.A);
    const seatBState = this.getGamePlayerState(PlayerSeat.B);
    const seatAPrivate = this.getPrivateStateBySeat(PlayerSeat.A);
    const seatBPrivate = this.getPrivateStateBySeat(PlayerSeat.B);

    if (!seatAState || !seatBState || !seatAPrivate || !seatBPrivate) {
      return;
    }

    const seatACard =
      seatAPrivate.selectedCardIndex !== null
        ? seatAPrivate.handCards[seatAPrivate.selectedCardIndex]
        : null;
    const seatBCard =
      seatBPrivate.selectedCardIndex !== null
        ? seatBPrivate.handCards[seatBPrivate.selectedCardIndex]
        : null;

    if (!seatACard || !seatBCard) {
      return;
    }

    this.gameState.revealedSelectedCards = {
      A: seatACard,
      B: seatBCard,
    };

    const seatACardText = formatCardText(seatACard);
    const seatBCardText = formatCardText(seatBCard);
    const compareResult = compareCards(seatACard, seatBCard);
    this.discardSelectedCardsForAll();

    if (compareResult === 0) {
      seatAState.chips += seatAState.currentBet;
      seatBState.chips += seatBState.currentBet;
      this.gameState.pot = 0;

      this.finishRound(
        LastResolutionType.RevealDraw,
        `双方比牌平局，${seatACardText} 对 ${seatBCardText}，各自收回本回合下注。`,
        this.gameState.firstSeatThisRound,
      );
      return;
    }

    const winnerSeat = compareResult > 0 ? PlayerSeat.A : PlayerSeat.B;
    const loserSeat = getOpponentSeat(winnerSeat);
    this.awardPotToSeat(winnerSeat);

    this.finishRound(
      LastResolutionType.RevealWin,
      `${winnerSeat} 号位比牌获胜，${seatACardText} 对 ${seatBCardText}。`,
      loserSeat,
    );
  }

  private prepareRebuildSelectionForSeat(seat: PlayerSeat) {
    const privateState = this.getPrivateStateBySeat(seat);
    if (!privateState) {
      return;
    }

    const rebuildCards: string[] = [];

    while (rebuildCards.length < 4) {
      const nextCard = this.drawCard();
      if (!nextCard) {
        break;
      }

      rebuildCards.push(nextCard);
    }

    privateState.handCards = [];
    privateState.rebuildSelectableCards = rebuildCards;
    privateState.rebuildKeepCount = Math.min(2, rebuildCards.length);
    privateState.isAwaitingHandRebuild = rebuildCards.length > 0;
  }

  private resolveRebuildSelection(seat: PlayerSeat, selectedIndexes: number[]) {
    const privateState = this.getPrivateStateBySeat(seat);
    if (!privateState) {
      return;
    }

    const selectedCards = selectedIndexes.map((index) => privateState.rebuildSelectableCards[index]);
    const unselectedCards = privateState.rebuildSelectableCards.filter(
      (_card, index) => !selectedIndexes.includes(index),
    );

    privateState.handCards = selectedCards.filter(Boolean);
    privateState.rebuildSelectableCards = [];
    privateState.rebuildKeepCount = 0;
    privateState.isAwaitingHandRebuild = false;

    if (unselectedCards.length > 0) {
      this.deck = shuffle([...unselectedCards, ...this.deck]);
    }

    const roomPlayer = this.getPlayerBySeat(seat);
    if (roomPlayer) {
      this.sendPrivateState(roomPlayer.sessionId, privateState);
    }
  }

  private autoResolvePendingRebuild() {
    const seat = this.findPendingRebuildSeat();
    if (!seat) {
      this.advanceAfterRebuildSelection();
      return;
    }

    const privateState = this.getPrivateStateBySeat(seat);
    if (!privateState) {
      this.advanceAfterRebuildSelection();
      return;
    }

    const indexes = shuffle(
      Array.from({ length: privateState.rebuildSelectableCards.length }, (_, index) => index),
    ).slice(0, privateState.rebuildKeepCount);

    this.resolveRebuildSelection(seat, uniqueSortedIndexes(indexes));
    this.advanceAfterRebuildSelection();
  }

  private advanceAfterRebuildSelection() {
    if (!this.gameState) {
      return;
    }

    const pendingRebuildSeat = this.findPendingRebuildSeat();
    if (pendingRebuildSeat) {
      this.gameState.currentTurnSeat = pendingRebuildSeat;
      this.broadcastPrivateStates();
      this.broadcastRoomSnapshot();
      this.startPhaseCountdown(REBUILD_HAND_TIMEOUT_SEC, () => {
        this.autoResolvePendingRebuild();
      });
      this.scheduleBotTurnIfNeeded();
      return;
    }

    this.startActiveRound(this.gameState.firstSeatThisRound);
  }

  private finishRound(
    resolutionType: LastResolutionType,
    summary: string,
    nextFirstSeat: PlayerSeat,
  ) {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();

    for (const player of this.gameState.players) {
      const privateState = this.getPrivateStateBySeat(player.seat);
      player.selectedCardLocked = false;
      player.declaredType = null;
      player.handCount = privateState?.handCards.length ?? 0;
      player.currentBet = 0;
      player.status = PlayerRuntimeStatus.Waiting;
    }

    this.gameState.phase = RoundPhase.RoundSettled;
    this.gameState.currentTurnSeat = null;
    this.gameState.countdown = 0;
    this.gameState.lastResolution = {
      type: resolutionType,
      summary,
    };
    this.gameState.discardCount = this.discardPile.length;
    this.gameState.discardCards = [...this.discardPile];
    this.pendingRoundNextFirstSeat = nextFirstSeat;

    this.broadcastPrivateStates();
    this.broadcastRoomSnapshot();
    this.broadcast("server:game.round_settled", {});

    if (this.shouldFinishMatch()) {
      this.finishMatch();
      return;
    }

    this.scheduleRoundTransition(nextFirstSeat);
  }

  private resolveMatchWinnerSeat() {
    if (!this.gameState || this.gameState.players.length < 2) {
      return null;
    }

    const [left, right] = [...this.gameState.players].sort((a, b) => b.chips - a.chips);
    if (!left || !right || left.chips === right.chips) {
      return null;
    }

    return left.seat;
  }

  private async persistMatchResult(endReason: MatchEndReason) {
    if (!this.gameState || this.hasPersistedMatchResult) {
      return;
    }

    if (this.matchIncludedBot || this.hasBotPlayer()) {
      this.hasPersistedMatchResult = true;
      return;
    }

    const playerA = this.getPlayerBySeat(PlayerSeat.A);
    const playerB = this.getPlayerBySeat(PlayerSeat.B);
    const gamePlayerA = this.getGamePlayerState(PlayerSeat.A);
    const gamePlayerB = this.getGamePlayerState(PlayerSeat.B);
    const winnerSeat = this.resolveMatchWinnerSeat();
    if (!playerA || !playerB || !gamePlayerA || !gamePlayerB || !winnerSeat) {
      return;
    }

    const endedAt = new Date();
    const startedAt = this.matchStartedAt ?? endedAt;
    const registeredSeatUpdates = [playerA, playerB]
      .filter(
        (player): player is RuntimePlayer & { authId: string } =>
          player.identityType === IdentityType.Registered && !!player.authId,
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
          playerAFinalChips: gamePlayerA.chips,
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
          playerBFinalChips: gamePlayerB.chips,
        },
      }),
      ...registeredSeatUpdates,
    ]);

    this.hasPersistedMatchResult = true;
  }

  private schedulePlayerCleanup(seat: PlayerSeat, delayMs = ROUND_SETTLE_DELAY_MS) {
    this.clearPlayerCleanupTimeout(seat);
    const timer = setTimeout(() => {
      this.playerCleanupTimeouts.delete(seat);
      const player = this.getPlayerBySeat(seat);
      if (!player) {
        return;
      }

      this.finalizePlayerLeave(player);
    }, delayMs);
    this.playerCleanupTimeouts.set(seat, timer);
  }

  private handlePlayerQuit(player: RuntimePlayer) {
    if (!this.gameState || this.state.roomStatus !== RoomStatus.Playing) {
      this.finalizePlayerLeave(player);
      return;
    }

    const winnerSeat = getOpponentSeat(player.seat);
    const winner = this.getGamePlayerState(winnerSeat);
    const loser = this.getGamePlayerState(player.seat);

    if (winner && loser) {
      this.clearPhaseCountdown();
      this.clearRoundTransition();
      this.awardPotToSeat(winnerSeat);
      loser.chips = 0;
      loser.status = PlayerRuntimeStatus.Folded;
      winner.status = PlayerRuntimeStatus.Waiting;
      this.gameState.lastResolution = {
        type: LastResolutionType.FoldWin,
        summary: `${winnerSeat} 号位因对手退出获胜，整局比赛结束。`,
      };
    }

    this.finishMatch(MatchEndReason.Quit);
    this.schedulePlayerCleanup(player.seat, MATCH_FINISH_CLEANUP_DELAY_MS);
  }
  private finishMatch(endReason: MatchEndReason = MatchEndReason.Normal) {
    if (!this.gameState) {
      return;
    }

    this.clearPhaseCountdown();
    this.state.roomStatus = RoomStatus.Finished;
    this.gameState.phase = RoundPhase.MatchFinished;
    this.gameState.currentTurnSeat = null;
    this.gameState.countdown = 0;
    this.rematchRequestedSeats.clear();
    this.broadcastRoomSnapshot();
    this.broadcast("server:game.match_finished", {});
    void this.persistMatchResult(endReason).catch((error: unknown) => {
      console.error(`[room:${this.roomId}] failed to persist match result`, error);
    });
  }

  private startRematch() {
    const seatedPlayers = Array.from(this.players.values()).sort((left, right) =>
      left.seat.localeCompare(right.seat),
    );
    if (seatedPlayers.length !== 2) {
      return;
    }

    this.clearPhaseCountdown();
    this.clearRoundTransition();
    this.clearAllReconnectCountdowns();
    this.clearAllPlayerCleanupTimeouts();
    this.rematchRequestedSeats.clear();
    this.deck = createDeck();
    this.discardPile = [];
    this.equalCheckCount = 0;
    this.pendingRoundNextFirstSeat = null;
    this.matchStartedAt = new Date();
    this.hasPersistedMatchResult = false;
    this.matchIncludedBot = this.hasBotPlayer();
    this.clearBotTimers();
    this.state.roomStatus = RoomStatus.Playing;

    const firstSeatThisRound = Math.random() > 0.5 ? PlayerSeat.A : PlayerSeat.B;

    this.gameState = {
      matchId: this.roomId,
      roundNumber: 0,
      phase: RoundPhase.Dealing,
      currentTurnSeat: null,
      firstSeatThisRound,
      pot: 0,
      countdown: 0,
      discardCount: 0,
      discardCards: [],
      players: seatedPlayers.map((player) => ({
        seat: player.seat,
        chips: INITIAL_CHIPS,
        challengeCountLeft: MAX_CHALLENGE_COUNT,
        declaredType: null,
        selectedCardLocked: false,
        currentBet: 0,
        handCount: 0,
        status: PlayerRuntimeStatus.Waiting,
      })),
      revealedSelectedCards: {
        A: null,
        B: null,
      },
      revealedChallengeHand: null,
      lastResolution: null,
    };

    for (const player of seatedPlayers) {
      this.privateStates.set(player.sessionId, this.createEmptyPrivateState());
    }

    this.broadcastRematchState();
    this.prepareNextRound(firstSeatThisRound);
  }

  private broadcastRematchState() {
    this.broadcastRoomSnapshot();
  }

  private shouldFinishMatch() {
    return this.gameState?.players.some((player) => player.chips <= 0) ?? false;
  }

  private broadcastActionApplied(seat: PlayerSeat, action: PlayerActionType, amount?: number) {
    this.broadcast("server:game.action_applied", {
      playerId: seat,
      action,
      amount,
    } satisfies ServerEventMap["server:game.action_applied"]);
  }

  private applyBet(player: InGamePlayerState, amount: number) {
    if (!this.gameState) {
      return;
    }

    player.chips -= amount;
    player.currentBet += amount;
    this.gameState.pot += amount;
  }

  private canAfford(player: InGamePlayerState, amount: number) {
    return player.chips >= amount;
  }

  private awardPotToSeat(seat: PlayerSeat) {
    if (!this.gameState) {
      return;
    }

    const player = this.getGamePlayerState(seat);
    if (!player) {
      return;
    }

    player.chips += this.gameState.pot;
    this.gameState.pot = 0;
  }

  private transferChips(fromSeat: PlayerSeat, toSeat: PlayerSeat, amount: number) {
    const fromPlayer = this.getGamePlayerState(fromSeat);
    const toPlayer = this.getGamePlayerState(toSeat);

    if (!fromPlayer || !toPlayer || amount <= 0) {
      return 0;
    }

    const actualAmount = Math.min(fromPlayer.chips, amount);
    fromPlayer.chips -= actualAmount;
    toPlayer.chips += actualAmount;
    return actualAmount;
  }

  private discardSelectedCardsForAll() {
    for (const player of this.gameState?.players ?? []) {
      this.discardSelectedCardForSeat(player.seat);
    }
  }

  private discardSelectedCardForSeat(seat: PlayerSeat) {
    const privateState = this.getPrivateStateBySeat(seat);
    if (!privateState || privateState.selectedCardIndex === null) {
      return;
    }

    const [discardedCard] = privateState.handCards.splice(privateState.selectedCardIndex, 1);
    if (discardedCard) {
      this.discardPile.push(discardedCard);
    }

    privateState.selectedCardIndex = null;
    privateState.submittedDeclareType = null;
  }

  private discardAllCardsForSeat(seat: PlayerSeat) {
    const privateState = this.getPrivateStateBySeat(seat);
    if (!privateState) {
      return;
    }

    this.discardPile.push(...privateState.handCards);
    privateState.handCards = [];
    privateState.selectedCardIndex = null;
    privateState.submittedDeclareType = null;
  }

  private setCurrentTurn(seat: PlayerSeat) {
    if (!this.gameState) {
      return;
    }

    this.gameState.currentTurnSeat = seat;
    for (const player of this.gameState.players) {
      player.status =
        player.seat === seat ? PlayerRuntimeStatus.Acting : PlayerRuntimeStatus.Waiting;
    }
  }

  private getActingContext(client: Client) {
    const roomPlayer = this.getPlayerBySessionId(client.sessionId);
    if (!roomPlayer || !this.gameState) {
      return null;
    }

    return this.getActingContextBySeat(roomPlayer.seat, client);
  }

  private getActingContextBySeat(seat: PlayerSeat, client?: Client) {
    if (!this.gameState) {
      return null;
    }

    if (this.gameState.phase !== RoundPhase.Betting) {
      if (client) {
        this.sendServerError(
          client,
          ErrorCode.InvalidPhase,
          "Current phase does not accept betting actions.",
        );
      }
      return null;
    }

    if (this.gameState.currentTurnSeat !== seat) {
      if (client) {
        this.sendServerError(client, ErrorCode.NotYourTurn, "It is not your turn.");
      }
      return null;
    }

    const roomPlayer = this.getPlayerBySeat(seat);
    const actingPlayer = this.getGamePlayerState(seat);
    const opponentPlayer = this.getGamePlayerState(getOpponentSeat(seat));
    if (!roomPlayer || !actingPlayer || !opponentPlayer) {
      return null;
    }

    return {
      actingPlayer,
      opponentPlayer,
      roomPlayer,
    };
  }

  private findPendingRebuildSeat() {
    for (const player of this.gameState?.players ?? []) {
      const privateState = this.getPrivateStateBySeat(player.seat);
      if (privateState?.isAwaitingHandRebuild) {
        return player.seat;
      }
    }

    return null;
  }

  private getAvailableSeat() {
    const usedSeats = new Set(Array.from(this.players.values(), (player) => player.seat));

    if (!usedSeats.has(PlayerSeat.A)) {
      return PlayerSeat.A;
    }

    if (!usedSeats.has(PlayerSeat.B)) {
      return PlayerSeat.B;
    }

    return null;
  }

  private getPlayerBySessionId(sessionId: string) {
    return this.players.get(sessionId) ?? null;
  }

  private getPlayerBySeat(seat: PlayerSeat) {
    return Array.from(this.players.values()).find((player) => player.seat === seat) ?? null;
  }

  private getGamePlayerState(seat: PlayerSeat) {
    return this.gameState?.players.find((player) => player.seat === seat) ?? null;
  }

  private getPrivateStateBySeat(seat: PlayerSeat) {
    const player = this.getPlayerBySeat(seat);
    if (!player) {
      return null;
    }

    return this.privateStates.get(player.sessionId) ?? null;
  }

  private resetMatchContext() {
    this.clearPhaseCountdown();
    this.clearRoundTransition();
    this.clearBotTimers();
    this.clearAllReconnectCountdowns();
    this.clearAllPlayerCleanupTimeouts();
    this.gameState = null;
    this.deck = [];
    this.discardPile = [];
    this.equalCheckCount = 0;
    this.rematchRequestedSeats.clear();
    this.pendingRoundNextFirstSeat = null;
    this.matchStartedAt = null;
    this.hasPersistedMatchResult = false;
    this.matchIncludedBot = false;
    this.privateStates.clear();
  }

  private scheduleRoundTransition(nextFirstSeat: PlayerSeat) {
    this.pendingRoundNextFirstSeat = nextFirstSeat;
    this.clearRoundTransition();
    this.roundTransitionTimeout = setTimeout(() => {
      this.roundTransitionTimeout = null;
      this.pendingRoundNextFirstSeat = null;
      this.prepareNextRound(nextFirstSeat);
    }, ROUND_SETTLE_DELAY_MS);
  }

  private rejectIfReconnectPending(client: Client) {
    if (this.disconnectedSeats.size === 0) {
      return false;
    }

    this.sendServerError(
      client,
      ErrorCode.InvalidPhase,
      "Opponent reconnection is in progress. Please wait.",
    );
    return true;
  }

  private restorePlayerConnection(seat: PlayerSeat) {
    const player = this.getPlayerBySeat(seat);
    if (!player) {
      return;
    }

    const disconnectedEntry = this.clearReconnectCountdownForSeat(seat);
    player.isConnected = true;
    this.syncRoomStatus();

    const gamePlayer = this.getGamePlayerState(seat);
    if (gamePlayer) {
      gamePlayer.status =
        disconnectedEntry?.previousStatus ??
        (this.gameState?.currentTurnSeat === seat
          ? PlayerRuntimeStatus.Acting
          : PlayerRuntimeStatus.Waiting);
    }

    const client = this.clients.find((item) => item.sessionId === player.sessionId);
    if (client) {
      this.handleSync(client);
    }

    this.broadcast("server:connection.opponent_reconnected", {});
    this.broadcastRoomSnapshot();

    if (this.disconnectedSeats.size === 0) {
      this.resumePausedFlow();
      this.scheduleBotTurnIfNeeded();
    }
  }

  private resumePausedFlow() {
    if (this.gameState) {
      switch (this.gameState.phase) {
        case RoundPhase.Declare:
          this.startPhaseCountdown(DECLARE_TIMEOUT_SEC, () => {
            this.autoResolveDeclareSelections();
          });
          return;
        case RoundPhase.Select:
          this.startPhaseCountdown(SELECT_CARD_TIMEOUT_SEC, () => {
            this.autoResolveCardSelections();
          });
          return;
        case RoundPhase.Betting:
          this.startBettingTurnCountdown();
          return;
        case RoundPhase.Dealing:
          if (this.findPendingRebuildSeat()) {
            this.startPhaseCountdown(REBUILD_HAND_TIMEOUT_SEC, () => {
              this.autoResolvePendingRebuild();
            });
          }
          return;
        case RoundPhase.RoundSettled:
          if (this.pendingRoundNextFirstSeat) {
            this.scheduleRoundTransition(this.pendingRoundNextFirstSeat);
          }
          return;
        default:
          return;
      }
    }

    if (
      this.state.roomStatus === RoomStatus.Readying &&
      this.players.size === 2 &&
      Array.from(this.players.values()).every((item) => item.isReady && item.isConnected)
    ) {
      this.tryStartCountdown();
    }
  }

  private handleReconnectTimeout(seat: PlayerSeat) {
    this.clearReconnectCountdownForSeat(seat);

    const player = this.getPlayerBySeat(seat);
    if (!player) {
      return;
    }

    this.broadcast("server:connection.reconnect_failed", {});

    if (this.gameState && this.state.roomStatus === RoomStatus.Playing) {
      const winnerSeat = getOpponentSeat(seat);
      const winner = this.getGamePlayerState(winnerSeat);
      const loser = this.getGamePlayerState(seat);

      if (winner && loser) {
        this.clearPhaseCountdown();
        this.clearRoundTransition();
        this.awardPotToSeat(winnerSeat);
        loser.chips = 0;
        loser.status = PlayerRuntimeStatus.Disconnected;
        winner.status = PlayerRuntimeStatus.Waiting;
        this.gameState.lastResolution = {
          type: LastResolutionType.DisconnectWin,
          summary: `${winnerSeat} 号位因对手断线超时获胜，整局比赛结束。`,
        };
      }

      this.finishMatch(MatchEndReason.DisconnectLoss);
      this.schedulePlayerCleanup(seat, MATCH_FINISH_CLEANUP_DELAY_MS);
      return;
    }

    this.finalizePlayerLeave(player);
  }

  private finalizePlayerLeave(player: RuntimePlayer) {
    this.players.delete(player.sessionId);
    this.privateStates.delete(player.sessionId);
    this.clearStartCountdown();
    this.clearRoundTransition();
    this.clearPhaseCountdown();
    this.clearBotTimers();
    this.clearReconnectCountdownForSeat(player.seat);
    this.clearPlayerCleanupTimeout(player.seat);
    this.rematchRequestedSeats.delete(player.seat);

    if (this.players.size > 0 && Array.from(this.players.values()).every((item) => item.isBot)) {
      for (const bot of Array.from(this.players.values())) {
        this.players.delete(bot.sessionId);
        this.privateStates.delete(bot.sessionId);
      }
      this.resetMatchContext();
      this.state.roomStatus = RoomStatus.Waiting;
      void this.unlock();
      if (this.clients.length === 0) {
        void this.disconnect();
      }
      return;
    }

    if (this.players.size < 2) {
      this.resetMatchContext();
      this.state.roomStatus = RoomStatus.Waiting;
      void this.unlock();
    }

    this.syncRoomStatus();

    this.broadcast("server:room.player_left", {
      seat: player.seat,
      displayName: player.displayName,
    } satisfies ServerEventMap["server:room.player_left"]);
    this.broadcastRoomSnapshot();
  }

  private getBotPlayer() {
    return Array.from(this.players.values()).find((player) => player.isBot) ?? null;
  }

  private hasBotPlayer() {
    return Boolean(this.getBotPlayer());
  }

  private scheduleBotAction(delayMs: number, action: () => void) {
    const timer = setTimeout(() => {
      this.botTimers.delete(timer);
      action();
    }, delayMs);
    this.botTimers.add(timer);
  }

  private clearBotTimers() {
    for (const timer of this.botTimers) {
      clearTimeout(timer);
    }
    this.botTimers.clear();
  }

  private scheduleBotTurnIfNeeded() {
    if (!this.gameState || this.disconnectedSeats.size > 0) {
      return;
    }

    const bot = this.getBotPlayer();
    if (!bot) {
      return;
    }

    const botGamePlayer = this.getGamePlayerState(bot.seat);
    if (!botGamePlayer) {
      return;
    }

    const roundNumber = this.gameState.roundNumber;
    const matchId = this.gameState.matchId;

    if (this.gameState.phase === RoundPhase.Dealing && this.gameState.currentTurnSeat === bot.seat) {
      this.scheduleBotAction(this.botActionDelayMs, () => {
        if (
          !this.gameState ||
          this.disconnectedSeats.size > 0 ||
          this.gameState.matchId !== matchId ||
          this.gameState.phase !== RoundPhase.Dealing ||
          this.gameState.currentTurnSeat !== bot.seat
        ) {
          return;
        }

        const privateState = this.getPrivateStateBySeat(bot.seat);
        if (!privateState || !privateState.isAwaitingHandRebuild) {
          return;
        }

        const indexes = decideBotRebuildHand(
          privateState.rebuildSelectableCards,
          privateState.rebuildKeepCount,
        );
        this.resolveRebuildSelection(bot.seat, indexes);
        this.advanceAfterRebuildSelection();
      });
      return;
    }

    if (this.gameState.phase === RoundPhase.Declare && !botGamePlayer.declaredType) {
      this.scheduleBotAction(this.botActionDelayMs, () => {
        if (
          !this.gameState ||
          this.disconnectedSeats.size > 0 ||
          this.gameState.matchId !== matchId ||
          this.gameState.roundNumber !== roundNumber ||
          this.gameState.phase !== RoundPhase.Declare
        ) {
          return;
        }

        const currentBot = this.getGamePlayerState(bot.seat);
        const privateState = this.getPrivateStateBySeat(bot.seat);
        if (!currentBot || currentBot.declaredType || !privateState) {
          return;
        }

        const declareType = decideBotDeclare(privateState.handCards);
        this.applyDeclare(bot.seat, declareType);
      });
      return;
    }

    if (this.gameState.phase === RoundPhase.Select && !botGamePlayer.selectedCardLocked) {
      this.scheduleBotAction(this.botActionDelayMs, () => {
        if (
          !this.gameState ||
          this.disconnectedSeats.size > 0 ||
          this.gameState.matchId !== matchId ||
          this.gameState.roundNumber !== roundNumber ||
          this.gameState.phase !== RoundPhase.Select
        ) {
          return;
        }

        const currentBot = this.getGamePlayerState(bot.seat);
        const opponent = this.getGamePlayerState(getOpponentSeat(bot.seat));
        const privateState = this.getPrivateStateBySeat(bot.seat);
        if (!currentBot || currentBot.selectedCardLocked || !privateState) {
          return;
        }

        const selectedCardIndex = decideBotSelectCard(
          privateState.handCards,
          opponent?.declaredType ?? null,
        );
        this.applySelectCard(bot.seat, selectedCardIndex);
      });
      return;
    }

    if (this.gameState.phase === RoundPhase.Betting && this.gameState.currentTurnSeat === bot.seat) {
      this.scheduleBotAction(this.botActionDelayMs, () => {
        if (
          !this.gameState ||
          this.disconnectedSeats.size > 0 ||
          this.gameState.matchId !== matchId ||
          this.gameState.roundNumber !== roundNumber
        ) {
          return;
        }

        const context = this.getActingContextBySeat(bot.seat);
        if (!context) {
          return;
        }

        const privateState = this.getPrivateStateBySeat(bot.seat);
        const selectedCard =
          privateState && privateState.selectedCardIndex !== null
            ? (privateState.handCards[privateState.selectedCardIndex] ?? null)
            : null;
        const decision = decideBotBettingAction({
          actingPlayer: context.actingPlayer,
          opponentPlayer: context.opponentPlayer,
          pot: this.gameState.pot,
          selectedCard,
        });

        switch (decision.type) {
          case "CHECK":
            this.applyCheck(context);
            return;
          case "CALL":
            this.applyCall(context);
            return;
          case "RAISE":
            this.applyRaise(context, decision.amount);
            return;
          case "CHALLENGE":
            this.executeChallenge(context);
            return;
          case "FOLD":
            this.applyFold(context);
        }
      });
    }
  }
  private broadcastRoomSnapshot() {
    this.broadcast("server:room.snapshot", {
      room: this.serializeRoomState(),
    } satisfies ServerEventMap["server:room.snapshot"]);
  }

  private sendServerError(client: Client, code: ErrorCode, message: string) {
    client.send("server:error", {
      code,
      message,
    } satisfies ServerEventMap["server:error"]);
  }

  private serializeRoomState(): RoomState {
    return {
      roomId: this.state.roomId,
      roomCode: this.state.roomCode,
      roomStatus: this.state.roomStatus,
      players: Array.from(this.players.values())
        .sort((left, right) => left.seat.localeCompare(right.seat))
        .map(({ authId: _authId, ...player }) => ({ ...player })),
      game: this.gameState
        ? {
            ...this.gameState,
            discardCount: this.discardPile.length,
            discardCards: [...this.discardPile],
            players: this.gameState.players.map((player) => ({ ...player })),
            revealedSelectedCards: { ...this.gameState.revealedSelectedCards },
            revealedChallengeHand: this.gameState.revealedChallengeHand
              ? {
                  ...this.gameState.revealedChallengeHand,
                  handCards: [...this.gameState.revealedChallengeHand.handCards],
                }
              : null,
            lastResolution: this.gameState.lastResolution
              ? { ...this.gameState.lastResolution }
              : null,
          }
        : null,
      rematch:
        this.rematchRequestedSeats.size > 0
          ? {
              requestedSeats: Array.from(this.rematchRequestedSeats.values()).sort(),
              isWaiting: this.rematchRequestedSeats.size < 2,
            }
          : null,
    };
  }
}


