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

### 服务端下发事件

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

#### 1. `client:game.declare_and_select`

表示提交当前回合的宣称与选牌。

V1.0 中，宣称和选牌合并为一个提交事件。

载荷：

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

表示跟注。

载荷：

```json
{}
```

#### 4. `client:game.raise`

表示加注。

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

#### 7. `client:game.rematch`

表示整局结束后请求再来一局。

载荷：

```json
{}
```

#### 8. `client:game.cancel_rematch`

表示取消再来一局意愿。

载荷：

```json
{}
```

### 对局相关服务端下发事件

#### 1. `server:game.round_started`

表示新回合开始。

#### 2. `server:game.declare_phase_started`

表示进入宣称与选牌阶段。

#### 3. `server:game.player_declared`

表示某位玩家已完成宣称与选牌。

该事件可以暴露宣称类型，但不能暴露对方手牌内容。

#### 4. `server:game.betting_started`

表示进入下注阶段。

#### 5. `server:game.action_applied`

表示某个下注动作已被服务端接受并生效。

示例载荷：

```json
{
  "playerId": "xxx",
  "action": "RAISE",
  "amount": 10
}
```

#### 6. `server:game.challenge_started`

表示进入质疑结算阶段。

#### 7. `server:game.challenge_result`

表示质疑结果已经产生。

示例载荷：

```json
{
  "result": "SUCCESS",
  "challengerId": "xxx",
  "targetId": "xxx"
}
```

#### 8. `server:game.reveal_started`

表示进入开牌比较阶段。

#### 9. `server:game.round_settled`

表示本回合已结算。

#### 10. `server:game.match_finished`

表示整局已结束。

#### 11. `server:game.rematch_waiting`

表示当前玩家已申请再来一局，正在等待对方确认。

#### 12. `server:game.rematch_confirmed`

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

建议结构：

```ts
type PlayerState = {
  seat: "A" | "B"
  identityType: "REGISTERED" | "GUEST"
  displayName: string
  isConnected: boolean
  isReady: boolean
}
```

### 对局状态

建议结构：

```ts
type GameState = {
  matchId: string
  roundNumber: number
  phase:
    | "DEALING"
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
  players: InGamePlayerState[]
  lastResolution: LastResolution | null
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

1. 宣称与选牌合并为一个提交事件。
2. 房间与对局主要依赖状态同步，事件只做辅助提示。
3. 保留独立的 `server:error` 通道。
4. 再来一局作为独立协议事件处理。
5. 客户端不允许上传结算结果类数据。
6. 对局日志主要由前端根据 `state + event` 生成。

---

## 十、一句话总结

V1.0 实时协议采用“服务端权威、状态同步为主、事件提示为辅”的设计，用统一的房间与对局协议支撑首页、房间、对局和重连流程。
