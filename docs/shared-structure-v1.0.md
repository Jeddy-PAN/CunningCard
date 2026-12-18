# CunningCard V1.0 Shared 结构定义

## 目标

本文档用于定义 CunningCard V1.0 中 `packages/shared` 的职责范围、目录结构，以及第一批必须存在的共享常量、枚举、类型和协议定义。

本文档的目标是让前端与后端在进入具体开发前，先统一“共享语言”。

---

## 一、Shared 的职责

`packages/shared` 在 V1.0 中只负责以下内容：

1. 共享常量
2. 共享枚举
3. 共享类型
4. 共享协议定义

`packages/shared` 不负责以下内容：

1. Vue 组件
2. Pinia store
3. 浏览器 API 逻辑
4. Colyseus Room 实现
5. Prisma 模型实现细节
6. Node 专属运行逻辑

---

## 二、目录结构建议

V1.0 的 `packages/shared` 建议采用以下目录结构：

```text
packages/shared/src/
  constants/
    game.ts
    identity.ts
  enums/
    identity-type.ts
    room-status.ts
    round-phase.ts
    declare-type.ts
    player-action-type.ts
    player-seat.ts
    player-runtime-status.ts
    match-end-reason.ts
    match-player-result.ts
    last-resolution-type.ts
    error-code.ts
  protocol/
    http/
    realtime/
  types/
    auth/
    room/
    game/
    records/
  index.ts
```

---

## 三、第一批共享常量

### `constants/game.ts`

实际导出常量：

1. `INITIAL_CHIPS = 1000`
2. `ANTE_AMOUNT = 1`
3. `DECLARE_SELECT_TIMEOUT_SEC = 15`
4. `DECLARE_TIMEOUT_SEC = 15`
5. `SELECT_CARD_TIMEOUT_SEC = 15`
6. `BETTING_ACTION_TIMEOUT_SEC = 15`
7. `REBUILD_HAND_TIMEOUT_SEC = 15`
8. `RECONNECT_TIMEOUT_SEC = 30`
9. `ROOM_RECONNECT_TIMEOUT_SEC = 8`
10. `MAX_CHALLENGE_COUNT = 2`
11. `MIN_RAISE_AMOUNT = 1`
12. `FIXED_BET_OPTIONS = [1, 10, 50]`（`@deprecated`，已被横向自由滑动条加注取代）

### 常量结论

1. 自由滑动条加注以 `MIN_RAISE_AMOUNT = 1` 为底限，上限由服务端和前端按双方有效剩余筹码动态计算
2. `All-in` 作为滑动条快捷预设提供，不作为固定常量数组项

### `constants/identity.ts`

建议包含：

1. `ACCOUNT_NAME_MIN_LENGTH = 6`
2. `ACCOUNT_NAME_MAX_LENGTH = 20`
3. `NICKNAME_MIN_LENGTH = 2`
4. `NICKNAME_MAX_LENGTH = 12`

---

## 四、第一批共享枚举

### 1. `IdentityType`

```ts
REGISTERED
GUEST
```

### 2. `RoomStatus`

```ts
WAITING
READYING
PLAYING
FINISHED
```

### 3. `RoundPhase`

```ts
DEALING
DECLARE
SELECT
DECLARE_SELECT
BETTING
CHALLENGE_RESOLVING
REVEALING
ROUND_SETTLED
MATCH_FINISHED
```

### 4. `DeclareType`

```ts
DOUBLE_HIGH
MIXED
DOUBLE_LOW
```

### 5. `PlayerActionType`

```ts
DECLARE_AND_SELECT
CHECK
CALL
RAISE
FOLD
CHALLENGE
READY
UNREADY
LEAVE_ROOM
REMATCH
CANCEL_REMATCH
```

### 6. `MatchEndReason`

```ts
NORMAL
DISCONNECT_LOSS
QUIT
```

### 7. `MatchPlayerResult`

```ts
WIN
LOSS
```

### 8. `PlayerSeat`

```ts
A
B
```

### 9. `PlayerRuntimeStatus`

```ts
WAITING
DECLARED
ACTING
CHECKED
CALLED
RAISED
FOLDED
CHALLENGING
DISCONNECTED
```

### 10. `LastResolutionType`

```ts
CHALLENGE_SUCCESS
CHALLENGE_FAIL
REVEAL_WIN
REVEAL_DRAW
FOLD_WIN
DISCONNECT_WIN
```

### 11. `ErrorCode`

建议包含：

```ts
ROOM_FULL
ROOM_NOT_FOUND
ALREADY_READY
NOT_READY
INVALID_PHASE
NOT_YOUR_TURN
INVALID_BET_AMOUNT
INSUFFICIENT_CHIPS
CHALLENGE_NOT_ALLOWED
CARD_ALREADY_LOCKED
DECLARE_REQUIRED
REMATCH_NOT_ALLOWED
INVALID_ACCOUNT_NAME
INVALID_NICKNAME
INVALID_PASSWORD
ACCOUNT_NAME_EXISTS
NICKNAME_EXISTS
INVALID_CAPTCHA
CAPTCHA_EXPIRED
INVALID_CREDENTIALS
UNAUTHORIZED
GUEST_UPGRADE_NOT_ALLOWED
```

---

## 五、第一批共享类型

### `types/auth`

建议包含：

#### `AuthIdentity`

```ts
type AuthIdentity = {
  id: string
  identityType: IdentityType
  accountName?: string
  nickname: string
}
```

#### `AuthSession`

```ts
type AuthSession = {
  user: AuthIdentity | null
  isAuthenticated: boolean
}
```

#### `UserGameStats`

```ts
type UserGameStats = {
  totalMatches: number
  wins: number
  losses: number
  lastCompletedMatchAt: string | null
}
```

### `types/room`

建议包含：

#### `RoomPlayer`

```ts
type RoomPlayer = {
  sessionId: string
  seat: PlayerSeat
  identityType: IdentityType
  displayName: string
  isConnected: boolean
  isReady: boolean
  isBot?: boolean
}
```

#### `RematchState`

```ts
type RematchState = {
  requestedSeats: PlayerSeat[]
  isWaiting: boolean
}
```

#### `RoomState`

```ts
type RoomState = {
  roomId: string
  roomCode: string
  roomStatus: RoomStatus
  players: RoomPlayer[]
  game: GameState | null
  rematch: RematchState | null
}
```

### `types/game`

建议包含：

#### `InGamePlayerState`

```ts
type InGamePlayerState = {
  seat: PlayerSeat
  chips: number
  challengeCountLeft: number
  declaredType: DeclareType | null
  selectedCardLocked: boolean
  currentBet: number
  handCount: number
  status: PlayerRuntimeStatus
}
```

#### `LastResolution`

```ts
type LastResolution = {
  type: LastResolutionType
  summary: string
}
```

#### `RevealedSelectedCards`

```ts
type RevealedSelectedCards = {
  A: string | null
  B: string | null
}
```

#### `RevealedChallengeHand`

```ts
type RevealedChallengeHand = {
  challengerSeat: PlayerSeat
  targetSeat: PlayerSeat
  declaredType: DeclareType
  actualDeclareType: DeclareType
  handCards: string[]
  isSuccess: boolean
}
```

#### `GameState`

```ts
type GameState = {
  matchId: string
  roundNumber: number
  phase: RoundPhase
  currentTurnSeat: PlayerSeat | null
  firstSeatThisRound: PlayerSeat
  pot: number
  countdown: number
  discardCount: number
  discardCards: string[]
  players: InGamePlayerState[]
  revealedSelectedCards: RevealedSelectedCards
  revealedChallengeHand: RevealedChallengeHand | null
  lastResolution: LastResolution | null
}
```

#### `GamePrivateState`

```ts
type GamePrivateState = {
  handCards: string[]
  submittedDeclareType: DeclareType | null
  selectedCardIndex: 0 | 1 | null
  rebuildSelectableCards: string[]
  rebuildKeepCount: number
  isAwaitingHandRebuild: boolean
}
```

#### `DeclarePayload` / `SelectCardPayload` / `DeclareAndSelectPayload`

```ts
type DeclarePayload = {
  declareType: DeclareType
}

type SelectCardPayload = {
  selectedCardIndex: 0 | 1
}

type DeclareAndSelectPayload = {
  declareType: DeclareType
  selectedCardIndex: 0 | 1
}
```

#### `RaisePayload` / `RebuildHandPayload`

```ts
type RaisePayload = {
  amount: number
}

type RebuildHandPayload = {
  selectedIndexes: number[]
}
```

### 类型结论

1. `selectedCardIndex` 在 V1.0 中固定为 `0 | 1`
2. V1.0 不额外发送手牌 ID

### `types/records`

建议包含：

#### `MatchRecordSummary`

```ts
type MatchRecordSummary = {
  id: string
  startedAt: string
  endedAt: string
  endReason: MatchEndReason
  playerANickname: string
  playerAResult: MatchPlayerResult
  playerAFinalChips: number
  playerBNickname: string
  playerBResult: MatchPlayerResult
  playerBFinalChips: number
}
```

### 记录类型结论

1. `MatchRecordSummary` 只保留整局摘要
2. V1.0 不在 shared 中加入回合细节记录类型

---

## 六、第一批实时协议类型

### `protocol/realtime`

建议定义事件名与载荷映射类型。

#### `ClientEventMap`

```ts
type ClientEventMap = {
  "client:room.sync": {}
  "client:room.ready": {}
  "client:room.unready": {}
  "client:room.leave": {}
  "client:room.add_bot": {}
  "client:room.remove_bot": {}
  "client:game.declare_and_select": DeclareAndSelectPayload
  "client:game.declare": DeclarePayload
  "client:game.select_card": SelectCardPayload
  "client:game.check": {}
  "client:game.call": {}
  "client:game.raise": RaisePayload
  "client:game.fold": {}
  "client:game.challenge": {}
  "client:game.rebuild_hand": RebuildHandPayload
  "client:game.rematch": {}
  "client:game.cancel_rematch": {}
}
```

#### `ServerEventMap`

```ts
type ServerEventMap = {
  "server:room.joined": { roomCode: string; seat: PlayerSeat }
  "server:room.snapshot": { room: RoomState }
  "server:room.player_joined": { seat: PlayerSeat; displayName: string }
  "server:room.player_left": { seat: PlayerSeat; displayName: string }
  "server:room.ready_changed": { seat: PlayerSeat; isReady: boolean }
  "server:room.starting": { countdown: number }
  "server:game.round_started": {}
  "server:game.private_state": { privateState: GamePrivateState }
  "server:game.declare_phase_started": {}
  "server:game.player_declared": { seat: PlayerSeat; declareType: DeclareType }
  "server:game.select_phase_started": {}
  "server:game.player_selected": { seat: PlayerSeat }
  "server:game.betting_started": {}
  "server:game.action_applied": { playerId: string; action: string; amount?: number }
  "server:game.challenge_started": {}
  "server:game.challenge_result": {
    result: "SUCCESS" | "FAIL"
    challengerId: string
    targetId: string
    declaredType: DeclareType
    actualDeclareType: DeclareType
    revealedHandCards: string[]
  }
  "server:game.reveal_started": {}
  "server:game.round_settled": {}
  "server:game.match_finished": {}
  "server:game.rematch_waiting": {}
  "server:game.rematch_confirmed": {}
  "server:connection.opponent_disconnected": {}
  "server:connection.opponent_reconnected": {}
  "server:connection.reconnect_countdown": { secondsLeft: number }
  "server:connection.reconnect_failed": {}
  "server:error": { code: ErrorCode; message: string }
}
```

### 实时协议结论

1. `server:game.player_declared` 允许立即携带对手宣称类型
2. 客户端不上传结算结果
3. V1.0 以状态同步为主，事件映射为辅

---

## 七、第一批 HTTP 类型

### `protocol/http`

建议第一批先包含请求响应类型：

1. `ApiSuccess<T>`
2. `ApiError`
3. `RegisterRequest`
4. `LoginRequest`
5. `GuestEnterResponse`
6. `AuthMeResponse`
7. `CaptchaResponse`

V1.0 暂时不强制在 shared 中引入运行时校验库。

### HTTP 类型结论

1. `shared` 在 V1.0 暂不引入 `zod` 等运行时校验库
2. 先以 TypeScript 类型定义为主

---

## 八、Shared 禁止事项

以下内容不应进入 `packages/shared`：

1. Vue 专用类型
2. Pinia store 类型
3. Prisma 模型直出类型
4. Colyseus Room 实现类
5. 浏览器 DOM 类型逻辑

---

## 九、一句话总结

V1.0 的 `packages/shared` 只负责前后端共同使用的常量、枚举、类型和协议定义，并以最小集合保证身份、房间、对局和接口层的语言统一。
