import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { Client } from "colyseus";
import {
  DeclareType,
  ErrorCode,
  IdentityType,
  INITIAL_CHIPS,
  PlayerSeat,
  RoomStatus,
  RoundPhase,
  type RoomState,
} from "@cunning-card/shared";

import { authTokens } from "../src/modules/auth/auth.tokens.js";
import { MatchRoom } from "../src/rooms/match-room.js";
import type {
  MatchPersistenceGateway,
  PersistMatchInput,
} from "../src/rooms/match-room.types.js";

type RecordedMessage = {
  type: string;
  payload: unknown;
};

type MockClient = Client & {
  sent: RecordedMessage[];
  left: boolean;
};

function createMockClient(sessionId: string): MockClient {
  const sent: RecordedMessage[] = [];
  const client = {
    sessionId,
    sent,
    left: false,
    send(type: string, payload: unknown) {
      sent.push({ type, payload });
    },
    leave() {
      client.left = true;
    },
  };

  return client as unknown as MockClient;
}

function createHarness(createOptions?: { withBot?: boolean }) {
  const room = new MatchRoom();
  const handlers = new Map<string, (client: Client, payload?: unknown) => void>();
  const broadcasts: RecordedMessage[] = [];
  const persistedMatches: PersistMatchInput[] = [];
  const lifecycleCounts = { locks: 0, unlocks: 0, disconnects: 0 };
  const mockPersistence: MatchPersistenceGateway = {
    async findActiveUser() {
      return null;
    },
    async persistMatchRecord(input) {
      persistedMatches.push(input);
    },
  };
  room.setPersistenceGateway(mockPersistence);
  const roomInternal = room as unknown as {
    listing: Record<string, unknown>;
    clients: Client[];
    lock: () => Promise<void>;
    unlock: () => Promise<void>;
    disconnect: () => Promise<void>;
    onMessage: (type: string, cb: (client: Client, payload?: unknown) => void) => void;
    broadcast: (type: string, payload?: unknown, options?: { except?: Client }) => void;
  };

  room.roomId = "TESTRM1";
  roomInternal.listing = {};
  roomInternal.clients = [];
  roomInternal.lock = async () => {
    lifecycleCounts.locks += 1;
  };
  roomInternal.unlock = async () => {
    lifecycleCounts.unlocks += 1;
  };
  roomInternal.disconnect = async () => {
    lifecycleCounts.disconnects += 1;
  };
  roomInternal.onMessage = (type, cb) => {
    handlers.set(type, cb);
  };
  roomInternal.broadcast = (type, payload, options) => {
    broadcasts.push({ type, payload });
    for (const client of roomInternal.clients) {
      if (options?.except === client) {
        continue;
      }
      client.send(type, payload);
    }
  };

  room.onCreate({ roomCode: "TEST01", ...createOptions });

  function getLatestSnapshot(): RoomState {
    for (let i = broadcasts.length - 1; i >= 0; i -= 1) {
      if (broadcasts[i]?.type === "server:room.snapshot") {
        return (broadcasts[i].payload as { room: RoomState }).room;
      }
    }
    throw new Error("No room snapshot broadcast yet");
  }

  function dispatch(type: string, client: Client, payload?: unknown) {
    const handler = handlers.get(type);
    assert.ok(handler, `Handler missing for ${type}`);
    handler(client, payload);
  }

  return {
    room,
    roomInternal,
    lifecycleCounts,
    handlers,
    broadcasts,
    persistedMatches,
    getLatestSnapshot,
    dispatch,
  };
}

function guestCookieHeader(guestId: string, nickname: string) {
  const token = authTokens.sign({
    identityType: IdentityType.Guest,
    guestId,
    nickname,
  });
  return { token, cookie: `${authTokens.cookieName}=${encodeURIComponent(token)}` };
}

describe("MatchRoom state machine & security", () => {
  const roomsToDispose: MatchRoom[] = [];

  afterEach((t) => {
    for (const room of roomsToDispose.splice(0)) {
      room.onDispose();
    }
    t.mock.timers.reset();
  });

  it("enforces onAuth, ignores spoofed JoinOptions, blocks ready during PLAYING, and verifies Call & Challenge flows", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });

    const { room, roomInternal, broadcasts, getLatestSnapshot, dispatch } = createHarness();
    roomsToDispose.push(room);

    const clientA = createMockClient("sess-a");
    const clientB = createMockClient("sess-b");

    // 1. Unauthenticated onAuth rejects
    await assert.rejects(
      () => room.onAuth(clientA, {}, { headers: {} }),
      /Unauthorized/,
    );

    // 2. Authenticated via Cookie & _authToken; spoofed options ignored
    const credA = guestCookieHeader("g-a", "RealAlice");
    const credB = guestCookieHeader("g-b", "RealBob");

    const authA = await room.onAuth(
      clientA,
      { authId: "spoof", displayName: "FakeA", identityType: IdentityType.Registered },
      { headers: { cookie: credA.cookie } },
    );
    const authB = await room.onAuth(
      clientB,
      { authId: "spoof", displayName: "FakeB", identityType: IdentityType.Registered },
      { token: credB.token, headers: {} },
    );

    roomInternal.clients.push(clientA, clientB);
    room.onJoin(clientA, { displayName: "FakeA" }, authA);
    room.onJoin(clientB, { displayName: "FakeB" }, authB);

    let snap = getLatestSnapshot();
    assert.equal(snap.players.length, 2);
    assert.equal(snap.players[0]?.displayName, "RealAlice");
    assert.equal(snap.players[1]?.displayName, "RealBob");

    // 3. Ready starts 3s countdown -> PLAYING
    dispatch("client:room.ready", clientA);
    dispatch("client:room.ready", clientB);
    t.mock.timers.tick(3000);

    snap = getLatestSnapshot();
    assert.equal(snap.roomStatus, RoomStatus.Playing);
    assert.equal(snap.game?.roundNumber, 1);
    assert.equal(snap.game?.phase, RoundPhase.Declare);

    const startedAtR1 = (room as unknown as { matchStartedAt: Date | null }).matchStartedAt;
    assert.ok(startedAtR1 instanceof Date);

    // Ready during PLAYING must fail
    const errBefore = clientA.sent.filter((m) => m.type === "server:error").length;
    dispatch("client:room.ready", clientA);
    const errorsAfterReady = clientA.sent.filter((m) => m.type === "server:error");
    assert.equal(errorsAfterReady.length, errBefore + 1);
    assert.equal((errorsAfterReady.at(-1)?.payload as { code: string }).code, ErrorCode.InvalidPhase);

    // 4. Round 1: Declare -> Select -> Betting -> Raise -> Call directly settles
    dispatch("client:game.declare", clientA, { declareType: DeclareType.Mixed });
    dispatch("client:game.declare", clientB, { declareType: DeclareType.Mixed });
    assert.equal(getLatestSnapshot().game?.phase, RoundPhase.Select);

    dispatch("client:game.select_card", clientA, { selectedCardIndex: 0 });
    dispatch("client:game.select_card", clientB, { selectedCardIndex: 0 });
    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.Betting);

    const bySeat = {
      [PlayerSeat.A]: clientA,
      [PlayerSeat.B]: clientB,
    };
    const firstSeat = snap.game!.currentTurnSeat!;
    const secondSeat = firstSeat === PlayerSeat.A ? PlayerSeat.B : PlayerSeat.A;

    // Over opponent stack raise rejected
    const opponentChips = snap.game!.players.find((p) => p.seat === secondSeat)!.chips;
    dispatch("client:game.raise", bySeat[firstSeat], { amount: opponentChips + 1 });
    const raiseErr = bySeat[firstSeat].sent.filter((m) => m.type === "server:error").at(-1);
    assert.equal((raiseErr?.payload as { code: string }).code, ErrorCode.InsufficientChips);

    // Valid raise + call -> directly enters ROUND_SETTLED
    dispatch("client:game.raise", bySeat[firstSeat], { amount: 100 });
    dispatch("client:game.call", bySeat[secondSeat]);

    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.RoundSettled);
    assert.equal(snap.game?.discardCards.length, 2);
    assert.equal(snap.game?.discardCount, 2);
    assert.equal(
      snap.game!.players[0]!.chips + snap.game!.players[1]!.chips,
      INITIAL_CHIPS * 2,
    );

    // 5. Advance 3s to Round 2 and verify matchStartedAt is preserved
    t.mock.timers.tick(3000);
    snap = getLatestSnapshot();
    assert.equal(snap.game?.roundNumber, 2);
    assert.equal(snap.game?.phase, RoundPhase.Declare);
    const startedAtR2 = (room as unknown as { matchStartedAt: Date | null }).matchStartedAt;
    assert.equal(startedAtR2?.getTime(), startedAtR1?.getTime());

    // 6. Test Challenge (success + fail rebuild) with controlled private hand cards
    const privateStates = (
      room as unknown as {
        privateStates: Map<string, { handCards: string[] }>;
      }
    ).privateStates;
    // Give A two high cards (DOUBLE_HIGH) and B two low cards (DOUBLE_LOW)
    privateStates.get(clientA.sessionId)!.handCards = ["SA", "HK"];
    privateStates.get(clientB.sessionId)!.handCards = ["S2", "D3"];

    // A lies DOUBLE_LOW, B tells truth DOUBLE_LOW
    dispatch("client:game.declare", clientA, { declareType: DeclareType.DoubleLow });
    dispatch("client:game.declare", clientB, { declareType: DeclareType.DoubleLow });
    dispatch("client:game.select_card", clientA, { selectedCardIndex: 0 });
    dispatch("client:game.select_card", clientB, { selectedCardIndex: 0 });

    snap = getLatestSnapshot();
    const r2First = snap.game!.currentTurnSeat!;
    if (r2First === PlayerSeat.A) {
      dispatch("client:game.check", clientA);
    }
    // B challenges A (A lied -> SUCCESS)
    dispatch("client:game.challenge", clientB);
    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.RoundSettled);
    assert.equal(snap.game?.revealedChallengeHand?.isSuccess, true);
    assert.deepEqual(snap.game?.revealedChallengeHand?.handCards, ["SA", "HK"]);
    assert.equal(snap.game?.players.find((p) => p.seat === PlayerSeat.B)?.challengeCountLeft, 2);
    assert.equal(snap.game?.discardCards.length, 5);

    // Advance 3s to Round 3 and test FAIL challenge -> 4 choose 2 rebuild
    t.mock.timers.tick(3000);
    snap = getLatestSnapshot();
    assert.equal(snap.game?.roundNumber, 3);
    privateStates.get(clientA.sessionId)!.handCards = ["SQ", "HJ"];
    privateStates.get(clientB.sessionId)!.handCards = ["S4", "D5"];

    dispatch("client:game.declare", clientA, { declareType: DeclareType.DoubleHigh });
    dispatch("client:game.declare", clientB, { declareType: DeclareType.DoubleLow });
    dispatch("client:game.select_card", clientA, { selectedCardIndex: 0 });
    dispatch("client:game.select_card", clientB, { selectedCardIndex: 0 });

    snap = getLatestSnapshot();
    const r3First = snap.game!.currentTurnSeat!;
    if (r3First === PlayerSeat.B) {
      dispatch("client:game.check", clientB);
    }
    // A challenges B (B told truth -> FAIL)
    dispatch("client:game.challenge", clientA);
    snap = getLatestSnapshot();
    assert.equal(snap.game?.revealedChallengeHand?.isSuccess, false);
    assert.deepEqual(snap.game?.revealedChallengeHand?.handCards, ["S4", "D5"]);
    assert.equal(snap.game?.players.find((p) => p.seat === PlayerSeat.A)?.challengeCountLeft, 1);

    // Advance 3s into Round 4 rebuild (DEALING)
    t.mock.timers.tick(3000);
    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.Dealing);
    assert.equal(snap.game?.currentTurnSeat, PlayerSeat.B);
    const bPrivate = clientB.sent
      .filter((m) => m.type === "server:game.private_state")
      .at(-1)?.payload as {
      privateState: { isAwaitingHandRebuild: boolean; rebuildSelectableCards: string[] };
    };
    assert.equal(bPrivate.privateState.isAwaitingHandRebuild, true);
    assert.equal(bPrivate.privateState.rebuildSelectableCards.length, 4);

    // B keeps cards 0 and 2 -> transitions into Round 3/4 DECLARE
    dispatch("client:game.rebuild_hand", clientB, { selectedIndexes: [0, 2] });
    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.Declare);
    assert.equal(snap.game?.roundNumber, 4);
    assert.ok(broadcasts.some((b) => b.type === "server:game.challenge_result"));
  });

  it("refunds unmatched excess bet on short-stack all-in call", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });

    const { room, roomInternal, getLatestSnapshot, persistedMatches, dispatch } = createHarness();
    roomsToDispose.push(room);

    const clientA = createMockClient("sess-sa");
    const clientB = createMockClient("sess-sb");
    const credA = guestCookieHeader("g-sa", "ShortA");
    const credB = guestCookieHeader("g-sb", "RichB");

    const authA = await room.onAuth(clientA, {}, { headers: { cookie: credA.cookie } });
    const authB = await room.onAuth(clientB, {}, { headers: { cookie: credB.cookie } });
    roomInternal.clients.push(clientA, clientB);
    room.onJoin(clientA, {}, authA);
    room.onJoin(clientB, {}, authB);

    dispatch("client:room.ready", clientA);
    dispatch("client:room.ready", clientB);
    t.mock.timers.tick(3000);

    // Force asymmetric stacks directly before betting resolves: A has 20, B has 1980
    const gameState = (
      room as unknown as {
        gameState: {
          players: Array<{ seat: PlayerSeat; chips: number }>;
        };
      }
    ).gameState;
    gameState.players.find((p) => p.seat === PlayerSeat.A)!.chips = 19;
    gameState.players.find((p) => p.seat === PlayerSeat.B)!.chips = 1979;

    dispatch("client:game.declare", clientA, { declareType: DeclareType.Mixed });
    dispatch("client:game.declare", clientB, { declareType: DeclareType.Mixed });
    dispatch("client:game.select_card", clientA, { selectedCardIndex: 0 });
    dispatch("client:game.select_card", clientB, { selectedCardIndex: 0 });

    const snap = getLatestSnapshot();
    const bySeat = { [PlayerSeat.A]: clientA, [PlayerSeat.B]: clientB };
    const firstSeat = snap.game!.currentTurnSeat!;
    if (firstSeat === PlayerSeat.A) {
      dispatch("client:game.check", clientA);
    }

    // Bypass client UI cap directly via internal state setup to verify server refund safety net:
    // B bets 50 (only 19 can be matched by A)
    const actingB = (
      room as unknown as {
        gameState: {
          pot: number;
          currentTurnSeat: PlayerSeat | null;
          players: Array<{ seat: PlayerSeat; chips: number; currentBet: number }>;
        };
      }
    ).gameState;
    const pB = actingB.players.find((p) => p.seat === PlayerSeat.B)!;
    pB.chips -= 50;
    pB.currentBet += 50;
    actingB.pot += 50;
    actingB.currentTurnSeat = PlayerSeat.A;

    dispatch("client:game.call", bySeat[PlayerSeat.A]);
    const settled = getLatestSnapshot();
    const chipsA = settled.game!.players.find((p) => p.seat === PlayerSeat.A)!.chips;
    const chipsB = settled.game!.players.find((p) => p.seat === PlayerSeat.B)!.chips;
    assert.equal(
      settled.game?.phase,
      chipsA === 0 ? RoundPhase.MatchFinished : RoundPhase.RoundSettled,
    );
    assert.equal(chipsA + chipsB, INITIAL_CHIPS * 2);
    assert.ok(
      (chipsA === 40 && chipsB === 1960) ||
        (chipsA === 20 && chipsB === 1980) ||
        (chipsA === 0 && chipsB === 2000),
    );
    await Promise.resolve();
    assert.equal(persistedMatches.length, chipsA === 0 ? 1 : 0);
  });

  it("supports adding/removing AI opponent in room and locks/unlocks seat appropriately", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });

    const { room, roomInternal, lifecycleCounts, getLatestSnapshot, dispatch } = createHarness();
    roomsToDispose.push(room);

    const clientA = createMockClient("sess-bot-add-a");
    const credA = guestCookieHeader("g-bot-add-a", "SoloPlayer");
    const authA = await room.onAuth(clientA, {}, { headers: { cookie: credA.cookie } });
    roomInternal.clients.push(clientA);
    room.onJoin(clientA, {}, authA);

    dispatch("client:room.add_bot", clientA);
    let snap = getLatestSnapshot();
    assert.equal(snap.players.length, 2);
    const botPlayer = snap.players.find((p) => p.isBot);
    assert.ok(botPlayer);
    assert.equal(botPlayer.isReady, true);
    assert.equal(lifecycleCounts.locks, 1);

    dispatch("client:room.remove_bot", clientA);
    snap = getLatestSnapshot();
    assert.equal(snap.players.length, 1);
    assert.equal(snap.players.some((p) => p.isBot), false);
    assert.equal(lifecycleCounts.unlocks, 1);

    dispatch("client:room.add_bot", clientA);
    dispatch("client:room.ready", clientA);
    t.mock.timers.tick(3000);

    snap = getLatestSnapshot();
    assert.equal(snap.roomStatus, RoomStatus.Playing);

    clientA.sent.length = 0;
    dispatch("client:room.remove_bot", clientA);
    const removeErr = clientA.sent.find((m) => m.type === "server:error");
    assert.equal((removeErr?.payload as { code?: ErrorCode })?.code, ErrorCode.InvalidPhase);
  });

  it("auto-joins bot with withBot, plays rounds automatically, supports AI rematch, and skips DB persistence", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
    const persistErrors: unknown[] = [];
    t.mock.method(console, "error", (...args: unknown[]) => {
      persistErrors.push(args);
    });

    const {
      room,
      roomInternal,
      lifecycleCounts,
      persistedMatches,
      getLatestSnapshot,
      dispatch,
    } = createHarness({
      withBot: true,
    });
    roomsToDispose.push(room);

    const clientA = createMockClient("sess-bot-play-a");
    const credA = guestCookieHeader("g-bot-play-a", "HumanTester");
    const authA = await room.onAuth(clientA, {}, { headers: { cookie: credA.cookie } });
    roomInternal.clients.push(clientA);
    room.onJoin(clientA, { withBot: true }, authA);

    let snap = getLatestSnapshot();
    assert.equal(snap.players.length, 2);
    assert.equal(snap.players.find((p) => p.isBot)?.isReady, true);

    dispatch("client:room.ready", clientA);
    t.mock.timers.tick(3000);
    t.mock.timers.tick(800);

    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.Declare);
    assert.ok(snap.game?.players.find((p) => p.seat === PlayerSeat.B)?.declaredType);

    dispatch("client:game.declare", clientA, { declareType: DeclareType.Mixed });
    t.mock.timers.tick(800);

    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.Select);
    assert.equal(snap.game?.players.find((p) => p.seat === PlayerSeat.B)?.selectedCardLocked, true);

    dispatch("client:game.select_card", clientA, { selectedCardIndex: 0 });
    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.Betting);

    // Finish the betting round cleanly even if AI acts first with a raise/check
    for (let step = 0; step < 6; step += 1) {
      t.mock.timers.tick(800);
      snap = getLatestSnapshot();
      if (snap.game?.phase !== RoundPhase.Betting) {
        break;
      }
      if (snap.game.currentTurnSeat === PlayerSeat.A) {
        const pA = snap.game.players.find((p) => p.seat === PlayerSeat.A)!;
        const pB = snap.game.players.find((p) => p.seat === PlayerSeat.B)!;
        if (pA.currentBet < pB.currentBet) {
          dispatch("client:game.call", clientA);
        } else {
          dispatch("client:game.check", clientA);
        }
      }
    }

    snap = getLatestSnapshot();
    assert.ok(
      snap.game?.phase === RoundPhase.RoundSettled ||
        snap.game?.phase === RoundPhase.MatchFinished,
      `Expected settled or finished phase, got ${snap.game?.phase}`,
    );

    // Force match end by folding or direct quit -> AI skips persistence & supports rematch
    if (snap.game?.phase === RoundPhase.RoundSettled) {
      t.mock.timers.tick(3000);
      const internalGame = (
        room as unknown as {
          gameState: { players: Array<{ seat: PlayerSeat; chips: number }>; phase: RoundPhase };
        }
      ).gameState;
      internalGame.players.find((p) => p.seat === PlayerSeat.A)!.chips = 0;
      (room as unknown as { finishMatch: () => void }).finishMatch();
    }

    snap = getLatestSnapshot();
    assert.equal(snap.game?.phase, RoundPhase.MatchFinished);
    assert.equal(
      (room as unknown as { matchIncludedBot: boolean; hasPersistedMatchResult: boolean })
        .matchIncludedBot,
      true,
    );
    assert.equal(
      (room as unknown as { hasPersistedMatchResult: boolean }).hasPersistedMatchResult,
      true,
    );
    assert.equal(persistedMatches.length, 0);
    assert.equal(persistErrors.length, 0);

    // Human requests rematch -> AI automatically confirms rematch
    dispatch("client:game.rematch", clientA);
    t.mock.timers.tick(800);
    snap = getLatestSnapshot();
    assert.equal(snap.roomStatus, RoomStatus.Playing);
    assert.equal(snap.game?.roundNumber, 1);

    // Leaving room cleans up virtual bot player & disposes empty bot room
    roomInternal.clients = [];
    const internal = room as unknown as {
      players: Map<string, { sessionId: string; isBot?: boolean }>;
      finalizePlayerLeave: (player: unknown) => void;
    };
    const humanRuntime = internal.players.get(clientA.sessionId);
    assert.ok(humanRuntime);
    internal.finalizePlayerLeave(humanRuntime);
    assert.equal(internal.players.size, 0);
    assert.equal(lifecycleCounts.disconnects, 1);
  });

  it("rejects duplicate account (same authId) joining the same room", async () => {
    const { room, roomInternal, getLatestSnapshot } = createHarness();
    roomsToDispose.push(room);

    const client1 = createMockClient("sess-dup-1");
    const client2 = createMockClient("sess-dup-2");
    const cred = guestCookieHeader("g-dup-shared", "SameUser");

    const auth1 = await room.onAuth(client1, {}, { headers: { cookie: cred.cookie } });
    const auth2 = await room.onAuth(client2, {}, { headers: { cookie: cred.cookie } });

    roomInternal.clients.push(client1, client2);
    room.onJoin(client1, {}, auth1);
    room.onJoin(client2, {}, auth2);

    assert.equal(client1.left, false);
    assert.equal(client2.left, true);
    const dupError = client2.sent.find((m) => m.type === "server:error");
    assert.equal((dupError?.payload as { code?: ErrorCode })?.code, ErrorCode.RoomFull);
    assert.equal(getLatestSnapshot().players.length, 1);
  });
});
