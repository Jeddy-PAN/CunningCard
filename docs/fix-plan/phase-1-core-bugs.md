# Phase 1：P0 核心逻辑与结算 Bug 修复清单

- **目标**：修复影响对局胜负数值、回合/整局结算表现、数据落库准确性与路由跳转的 P0 缺陷。
- **前置依赖**：无，可优先执行。
- **通用验证**：修复后须通过 `packages/shared`（如有改动）、`apps/server` 与 `apps/web` 类型检查，并通过双人完整对局走查所有修复点。

---

## 1.1 回合结算弹窗筹码差值失真与整局结束弹层冲突

### 现象与根因
1. **筹码差值与标题失真**：
   - 后端 `startActiveRound()`（`apps/server/src/rooms/match-room.ts` L1001-1009）在广播新回合快照前，已先扣除了 `ANTE_AMOUNT`（1 点底注）。
   - 前端 `connection.ts`（`apps/web/src/stores/connection.ts` L355-365）在收到新回合快照时才记录 `roundStartChipsBySeat`，导致记录的是“扣底注后”的筹码。
   - 回合结束计算 `chipDelta = nextLocalGamePlayer.chips - startChips`（`apps/web/src/stores/connection.ts` L389-402）时，**开牌平局**退回底注会被算成 `+1`（标题显示“本轮获胜”），**全过牌后弃牌**仅输掉底注会被算成 `0`（标题显示“本轮平局”）。
2. **整局结束时弹层遮挡**：
   - 整局结束（`RoundPhase.MatchFinished`）仍会触发 `roundResultNotice`（`apps/web/src/stores/connection.ts` L378-414）。
   - `GameRoundResultModal.vue`（`apps/web/src/features/game/components/GameRoundResultModal.vue` L31、L40）使用 `z-index: 112` 并固定提示“3 秒后进入下一轮”，直接盖在 `GameSettlementModal.vue`（`apps/web/src/features/game/components/GameSettlementModal.vue` L53，`z-index: 110`）上方。

### 涉及文件
- `apps/server/src/rooms/match-room.ts`（`startActiveRound` L1001-1009、`finishRound` L1449-1489）
- `apps/web/src/stores/connection.ts`（L355-414）
- `apps/web/src/features/game/components/GameRoundResultModal.vue`（L31、L40）
- `apps/web/src/features/game/components/GameSettlementModal.vue`（L53）

### 建议方案
1. **统一净盈亏口径**（二选一，推荐方式 A）：
   - **方式 A（前端即时修正，不改协议）**：在 `connection.ts` 仅当 `roundNumber` 为 `0` 或收到 `server:game.round_settled` 后的下一局初始化基准时，加上本回合已扣底注（`localGamePlayer.currentBet`）还原真实回合初筹码；或记录上一回合结束时的 `chips` 作为下一回合起始基线。
   - **方式 B（服务端权威下发，需改 `shared`）**：在 `LastResolution` 中由服务端直接附带各座位本轮净盈亏（`chipDeltas`）。
2. **隔离整局结束弹窗**：
   - 当 `nextRoomState.game?.phase === RoundPhase.MatchFinished` 或 `roomStatus === RoomStatus.Finished` 时，跳过 `setRoundResultNotice`（并清理未过期的 `roundResultNoticeTimeout`），直接展示 `GameSettlementModal`。

### 验收标准
- 开牌平局时，回合弹窗显示 `本轮平局` 且筹码变化为 `0`；
- 仅损失底注时，回合弹窗显示 `本轮失利` 且筹码变化为 `-1`；
- 一方筹码归零或认输/断线判负时，仅展示整局结算弹窗，不再出现“3 秒后进入下一轮”遮挡弹窗。

---

## 1.2 `MatchRecord.startedAt` 每回合被覆盖

### 现象与根因
- `initializeMatch()`（`apps/server/src/rooms/match-room.ts` L875）正确记录了整局开始时间 `this.matchStartedAt = new Date()`。
- 但 `prepareNextRound()`（`apps/server/src/rooms/match-room.ts` L932-933）在**每一回合开始前**都会再次执行：
  ```ts
  this.matchStartedAt = new Date();
  this.hasPersistedMatchResult = false;
  ```
- 结果导致多回合对局最终落库到 `MatchRecord.startedAt` 的时间实际上是最后一回合的开始时间，而非整局开始时间。

### 涉及文件
- `apps/server/src/rooms/match-room.ts`（`initializeMatch` L875-876、`prepareNextRound` L925-935、`startRematch` L1643-1697）

### 建议方案
1. 从 `prepareNextRound()` 中移除对 `this.matchStartedAt` 和 `this.hasPersistedMatchResult` 的重置；
2. 确保 `startRematch()` 在开启新一局时（调用 `prepareNextRound` 前）显式重置 `this.matchStartedAt = new Date()` 和 `this.hasPersistedMatchResult = false`（目前 `startRematch` L1643-1697 漏写了这两行，依赖了 `prepareNextRound`）。

### 验收标准
- 进行至少 2 个回合的对局并正常结束，查询数据库 `MatchRecord` 表，确认 `startedAt` 为第 1 回合开始前时间，早于 `endedAt` 且与第 1 回合一致；
- 再来一局结束后生成新的 `MatchRecord`，其 `startedAt` 为新对局开始时间且能正常落库。

---

## 1.3 短筹码跟注（All-in Call）未退还超额未匹配下注

### 现象与根因
- 在 `applyCall()`（`apps/server/src/rooms/match-room.ts` L1241-1258）中：
  ```ts
  const callAmount = Math.min(diff, context.actingPlayer.chips);
  this.applyBet(context.actingPlayer, callAmount);
  ...
  if (callAmount < diff) {
    context.opponentPlayer.status = PlayerRuntimeStatus.Waiting;
    this.resolveReveal();
    return;
  }
  ```
- 当跟注方筹码不足差额（`callAmount < diff`）时，系统直接进入 `resolveReveal()`，但对手此前多投入的 `excess = diff - callAmount` 仍留在 `pot` 与 `opponentPlayer.currentBet` 中，未做退还处理（若对手随后输掉比牌，对手会白白损失跟注方根本无法匹配的筹码；若平局，当前代码按 `currentBet` 退回，但对手本不该冒多余部分的风险）。
- 另外需核对：若跟注方筹码刚好够补齐（`callAmount === diff` 且此时跟注方或对手 `chips === 0`），`applyCall` L1260-1263 会把回合交回给对方继续下注，此时加注无意义。

### 涉及文件
- `apps/server/src/rooms/match-room.ts`（`applyCall` L1241-1264）

### 建议方案
1. 当 `callAmount < diff` 时，计算超额部分 `const excess = diff - callAmount`：
   - 从 `this.gameState.pot` 减去 `excess`；
   - 从 `context.opponentPlayer.currentBet` 减去 `excess`；
   - 将 `excess` 加回 `context.opponentPlayer.chips`；
   - 再调用 `this.resolveReveal()`。
2. 当双方任一方在 `applyCall` 后剩余筹码为 `0`（即至少一方已全下，无法再产生有效后续加注）且下注已补齐时，直接进入 `this.resolveReveal()`（需同步与 Phase 2.4 跟注规则确认衔接）。

### 验收标准
- 构造玩家 A 剩余 100 筹码加注 50、玩家 B 仅剩 20 筹码选择跟注的场景：
  - B 投入 20 筹码后，A 多出的 30 筹码立即退回给 A；
  - 奖池为双方等额有效下注之和（含底注）；
  - 若 B 赢得开牌，B 仅赢得有效匹配奖池，A 保留退回的 30 筹码；若 A 赢得开牌，A 收回匹配奖池与自身退回部分；
  - 全场总筹码守恒（A 筹码 + B 筹码 = `2 * INITIAL_CHIPS`）。

---

## 1.4 再来一局状态未重置与路由参数错误

### 现象与根因
1. **`hasSeenMatchFinished` 粘滞**：`useGamePageSession.ts`（`apps/web/src/features/game/composables/useGamePageSession.ts` L19、L107-145）在看到 `RoundPhase.MatchFinished` 后将局部变量 `hasSeenMatchFinished` 置为 `true`，但当双方在结算窗点击“再来一局”并重新进入 `RoundPhase.Declare` 时，该标志未重置为 `false`（当前靠 `gameState` 非空暂未误触发，但一旦新对局期间 `gameState` 短暂置空或重连同步过渡，会误把玩家跳回房间页并提示“对方已离开”）。
2. **创建房间误传查询参数**：`LandingPage.vue`（`apps/web/src/pages/LandingPage.vue` L136-144）在 `handleCreateRoom()` 中跳转房间页时附带了 `query: { mode: "matchmaking" }`，而 `handleRandomMatch()`（L161-166）反而未传。虽当前 `RoomPage.vue` 未读取该 query，但语义颠倒容易误导后续扩展。

### 涉及文件
- `apps/web/src/features/game/composables/useGamePageSession.ts`（L19、L107-145）
- `apps/web/src/pages/LandingPage.vue`（L136-167）

### 建议方案
1. 在 `useGamePageSession.ts` 的 `watch(() => gameStore.currentPhase, ...)` 中，当阶段回到活跃开局阶段（如 `Dealing` / `Declare`）时将 `hasSeenMatchFinished` 重置为 `false`。
2. 清理 `LandingPage.vue` 中 `handleCreateRoom()` 误加的 `query: { mode: "matchmaking" }`（或按实际来源标注 `create` / `matchmaking`）。

### 验收标准
- 双方完整打完一局并确认“再来一局”，新一局开始及切阶段过程中不会误跳转回 `/room`；
- 创建房间后的 URL 为 `/room/<ROOM_CODE>`，不再出现 `mode=matchmaking`。
