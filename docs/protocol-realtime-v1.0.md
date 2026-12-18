# CunningCard V1.0 实时协议定义

## 目标

本文档用于定义 CunningCard V1.0 的实时通信协议，用于规范前端与实时游戏服务之间的交互方式。

V1.0 实时协议主要覆盖：

1. 房间阶段协议
2. 对局阶段协议
3. 房间状态同步结构
4. 异常与重连协议

本文档是前端页面设计、实时服务实现和状态同步设计的共同依据。

---

## 一、协议原则

V1.0 实时协议遵循以下原则：

1. 服务端权威
   客户端只发送操作意图，不发送结算结果。

2. 客户端请求尽量简单
   客户端优先发送动作类型、参数值和必要上下文，不发送复杂计算结果。

3. 以状态同步为主，事件消息为辅
   房间和对局的主要局面由同步状态描述，事件消息主要用于提示和瞬时反馈。

4. 所有关键动作都要有失败返回
   非法操作、错误阶段、金额错误等情况都必须有明确错误反馈。

5. 命名风格统一
   1. 客户端上行事件统一使用 `client:*`
   2. 服务端下发事件统一使用 `server:*`

6. 连接鉴权不可伪造
   Colyseus `MatchRoom.onAuth` 必须校验签名的会话 JWT（从 `cc_auth` Cookie 或查询参数 `_authToken` 读取），并忽略客户端在 `JoinOptions` 中自行携带的 `authId` / `displayName` / `identityType`。

---

## 二、房间阶段协议

### 客户端上行事件

#### 1. `client:room.ready`

表示当前玩家设置为已准备。

载荷：

```json
{}
```

#### 2. `client:room.unready`

表示当前玩家取消准备。

载荷：

```json
{}
```

#### 3. `client:room.leave`

表示当前玩家主动离开房间。

载荷：

```json
{}
```

#### 4. `client:room.sync`

主动请求重新下发一次当前房间快照（及自己私有状态）。

载荷：

```json
{}
```

#### 5. `client:room.add_bot`

在等待/准备阶段且对手席位为空时，向房间添加内置均衡 AI 对手（同时锁定房间防止其他真人加入；也可在创建房间 `JoinOptions` 中携带 `withBot: true` 自动落座准备）。

载荷：

```json
{}
```

#### 6. `client:room.remove_bot`

在开局前将已入座的 AI 对手移出房间，重置本方准备状态并解锁房间席位。

载荷：

```json
{}
```

### 服务端下发事件

#### 0. `server:room.snapshot`

下发当前权威房间与公开对局状态快照。

载荷：

```json
{
  "room": { "...RoomState" }
}
```

#### 1. `server:room.joined`

表示当前用户已成功进入房间。

#### 2. `server:room.player_joined`

表示有新玩家加入房间。

#### 3. `server:room.player_left`

表示有玩家离开房间。

#### 4. `server:room.ready_changed`

表示某位玩家准备状态发生变化。

#### 5. `server:room.starting`

表示双方准备完成，即将开始游戏。

示例载荷：

```json
{
  "countdown": 3
}
```

#### 6. `server:error`

表示通用错误消息。

---

## 三、对局阶段协议

### 客户端上行事件

#### 1. `client:game.declare` / `client:game.select_card`（及兼容 `client:game.declare_and_select`）

当前实际对局将宣称与选牌拆分为顺序推进的两个阶段：先发送 `client:game.declare` 提交宣称，双方确认后进入选牌阶段再发送 `client:game.select_card`；`client:game.declare_and_select` 仍保留作为协议兼容。

`client:game.declare` 载荷：

```json
{
  "declareType": "DOUBLE_HIGH"
}
```

`client:game.select_card` 载荷：

```json
{
  "selectedCardIndex": 0
}
```

`client:game.declare_and_select` 载荷：

```json
{
  "declareType": "DOUBLE_HIGH",
  "selectedCardIndex": 0
}
```

允许的 `declareType`：

1. `DOUBLE_HIGH`
2. `MIXED`
3. `DOUBLE_LOW`

#### 2. `client:game.check`

表示过牌。

载荷：

```json
{}
```

#### 3. `client:game.call`

表示跟注补齐差额。补齐后服务端直接进入开牌比较阶段（若一方筹码不足全下，会自动退还多余未匹配下注）。

载荷：

```json
{}
```

#### 4. `client:game.raise`

表示加注。当前最小加注额为 `MIN_RAISE_AMOUNT = 1`，且服务端强制校验不超过双方有效剩余筹码上限 `min(己方剩余筹码 - 跟注差额, 对手剩余筹码)`。

载荷：

```json
{
  "amount": 10
}
```

#### 5. `client:game.fold`

表示弃牌。

载荷：

```json
{}
```

#### 6. `client:game.challenge`

表示发起质疑。

载荷：

```json
{}
```

#### 7. `client:game.rebuild_hand`

质疑失败后，被质疑方在下一回合初从 4 张候选手牌中选择保留的 2 张索引。

载荷：

```json
{
  "selectedIndexes": [0, 1]
}
```

#### 8. `client:game.rematch`

表示整局结束后请求再来一局。

载荷：

```json
{}
```

#### 9. `client:game.cancel_rematch`

表示取消再来一局意愿。

载荷：

```json
{}
```

### 对局相关服务端下发事件

#### 1. `server:game.round_started`

表示新回合开始。

#### 2. `server:game.private_state`

向当前连接玩家单独下发其私有手牌、已提交宣称、已选出牌索引及手牌重构待选信息。

#### 3. `server:game.declare_phase_started`

表示进入宣称阶段。

#### 4. `server:game.player_declared`

表示某位玩家已完成宣称。

该事件可以暴露宣称类型，但不能暴露对方手牌内容。

#### 5. `server:game.select_phase_started`

表示进入选牌阶段。

#### 6. `server:game.player_selected`

表示某位玩家已完成暗选牌并锁定。

#### 7. `server:game.betting_started`

表示进入下注阶段。

#### 8. `server:game.action_applied`

表示某个下注动作已被服务端接受并生效。

示例载荷：

```json
{
  "playerId": "xxx",
  "action": "RAISE",
  "amount": 10
}
```

#### 9. `server:game.challenge_started`

表示进入质疑结算阶段。

#### 10. `server:game.challenge_result`

表示质疑结果已经产生，并附带被质疑方亮出的实际手牌与宣称对比。

示例载荷：

```json
{
  "result": "SUCCESS",
  "challengerId": "A",
  "targetId": "B",
  "declaredType": "DOUBLE_HIGH",
  "actualDeclareType": "MIXED",
  "revealedHandCards": ["AH", "3C"]
}
```

#### 11. `server:game.reveal_started`

表示进入开牌比较阶段。

#### 12. `server:game.round_settled`

表示本回合已结算。

#### 13. `server:game.match_finished`

表示整局已结束。

#### 14. `server:game.rematch_waiting`

表示当前玩家已申请再来一局，正在等待对方确认。

#### 15. `server:game.rematch_confirmed`

表示双方确认，再来一局成立。

---

## 四、状态同步模型

V1.0 中，房间状态主要依赖状态同步，事件仅作为辅助提示。

### 顶层房间状态

建议结构：

```ts
type RoomState = {
  roomId: string
  roomCode: string
  roomStatus: "WAITING" | "READYING" | "PLAYING" | "FINISHED"
  players: PlayerState[]
  game: GameState | null
  rematch: RematchState | null
}
```

### 玩家状态

实际结构：

```ts
type PlayerState = {
  sessionId: string
  seat: "A" | "B"
  identityType: "REGISTERED" | "GUEST"
  displayName: string
  isConnected: boolean
  isReady: boolean
  isBot?: boolean
}
```

### 对局状态

实际结构：

```ts
type RevealedSelectedCards = {
  A: string | null
  B: string | null
}

type RevealedChallengeHand = {
  challengerSeat: "A" | "B"
  targetSeat: "A" | "B"
  declaredType: "DOUBLE_HIGH" | "MIXED" | "DOUBLE_LOW"
  actualDeclareType: "DOUBLE_HIGH" | "MIXED" | "DOUBLE_LOW"
  handCards: string[]
  isSuccess: boolean
}

type GameState = {
  matchId: string
  roundNumber: number
  phase:
    | "DEALING"
    | "DECLARE"
    | "SELECT"
    | "DECLARE_SELECT"
    | "BETTING"
    | "CHALLENGE_RESOLVING"
    | "REVEALING"
    | "ROUND_SETTLED"
    | "MATCH_FINISHED"
  currentTurnSeat: "A" | "B" | null
  firstSeatThisRound: "A" | "B"
  pot: number
  countdown: number
  discardCount: number
  discardCards: string[]
  players: InGamePlayerState[]
  revealedSelectedCards: RevealedSelectedCards
  revealedChallengeHand: RevealedChallengeHand | null
  lastResolution: LastResolution | null
}

type GamePrivateState = {
  handCards: string[]
  submittedDeclareType: "DOUBLE_HIGH" | "MIXED" | "DOUBLE_LOW" | null
  selectedCardIndex: 0 | 1 | null
  rebuildSelectableCards: string[]
  rebuildKeepCount: number
  isAwaitingHandRebuild: boolean
}
```

### 对局中玩家状态

建议结构：

```ts
type InGamePlayerState = {
  seat: "A" | "B"
  chips: number
  challengeCountLeft: number
  declaredType: "DOUBLE_HIGH" | "MIXED" | "DOUBLE_LOW" | null
  selectedCardLocked: boolean
  currentBet: number
  handCount: number
  status:
    | "WAITING"
    | "DECLARED"
    | "ACTING"
    | "CHECKED"
    | "CALLED"
    | "RAISED"
    | "FOLDED"
    | "CHALLENGING"
}
```

### 最近一次关键结算结果

建议结构：

```ts
type LastResolution = {
  type:
    | "CHALLENGE_SUCCESS"
    | "CHALLENGE_FAIL"
    | "REVEAL_WIN"
    | "REVEAL_DRAW"
    | "FOLD_WIN"
    | "DISCONNECT_WIN"
  summary: string
}
```

---

## 五、错误协议

V1.0 保留独立的通用错误通道：

### `server:error`

示例载荷：

```json
{
  "code": "NOT_YOUR_TURN",
  "message": "当前不是你的操作回合"
}
```

### 建议错误码

1. `ROOM_FULL`
2. `ROOM_NOT_FOUND`
3. `ALREADY_READY`
4. `NOT_READY`
5. `INVALID_PHASE`
6. `NOT_YOUR_TURN`
7. `INVALID_BET_AMOUNT`
8. `INSUFFICIENT_CHIPS`
9. `CHALLENGE_NOT_ALLOWED`
10. `CARD_ALREADY_LOCKED`
11. `DECLARE_REQUIRED`
12. `REMATCH_NOT_ALLOWED`

---

## 六、掉线与重连协议

### 服务端下发事件

#### 1. `server:connection.opponent_disconnected`

表示对手已断开连接，当前进入等待重连状态。

#### 2. `server:connection.opponent_reconnected`

表示对手已恢复连接。

#### 3. `server:connection.reconnect_countdown`

表示当前重连等待剩余时间。

示例载荷：

```json
{
  "secondsLeft": 18
}
```

#### 4. `server:connection.reconnect_failed`

表示重连超时，已按规则完成结算。

### 重连原则

1. 客户端刷新或断线后，应优先恢复原房间上下文。
2. 恢复成功后，应回到原房间与原对局状态，而不是重新走入房流程。
3. 当前局面仍以服务端同步状态为准。

---

## 七、日志生成原则

V1.0 的对局日志主要由客户端基于以下信息生成：

1. 房间状态同步
2. 对局状态同步
3. 服务端事件消息

服务端不需要单独下发完整的可展示日志文本。

---

## 八、动作命名收口

V1.0 建议统一使用以下动作语义：

1. `DECLARE_AND_SELECT`
2. `CHECK`
3. `CALL`
4. `RAISE`
5. `FOLD`
6. `CHALLENGE`
7. `READY`
8. `UNREADY`
9. `LEAVE_ROOM`
10. `REMATCH`
11. `CANCEL_REMATCH`

---

## 九、已确认的协议结论

1. 宣称与选牌采用顺序分步事件（`client:game.declare` + `client:game.select_card`），同时兼容 `client:game.declare_and_select`；涉及私有信息通过 `server:game.private_state` 下发，公开弃牌堆 `discardCards` 与质疑亮牌 `revealedChallengeHand` 通过房间快照同步。
2. 房间与对局主要依赖权威快照 `server:room.snapshot` 同步，事件只做辅助提示。
3. 保留独立的 `server:error` 通道。
4. Colyseus `MatchRoom.onAuth` 强校验签名 JWT（`cc_auth` Cookie 或 `_authToken`），拒绝客户端伪造身份参数；加注额受 `MIN_RAISE_AMOUNT = 1` 与双方有效剩余筹码上限约束，跟注（`client:game.call`）直接进入比牌揭示。
5. 再来一局作为独立协议事件处理，且双方各自断线由独立计时器隔离。
6. 客户端不允许上传结算结果类数据；对局日志主要由前端根据 `state + event` 生成。

---

## 十、一句话总结

V1.0 实时协议采用“服务端权威、状态同步为主、事件提示为辅”的设计，用统一的房间与对局协议支撑首页、房间、对局和重连流程。
