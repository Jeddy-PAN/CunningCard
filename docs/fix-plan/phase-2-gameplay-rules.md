# Phase 2：P1 核心玩法缺口与规则对齐清单

- **目标**：补齐影响玩家决策的核心牌局信息（质疑亮牌、剩余质疑次数、公开弃牌堆），并对齐规则文案与服务端/前端实际行为。
- **前置依赖**：建议在 Phase 1 完成后执行。本阶段会修改 `packages/shared` 协议结构，**每次改动 `packages/shared` 后必须执行 `build` 生成 `dist/`**。

---

## 2.1 质疑流程强制展示被质疑方 2 张手牌

### 现象与根因
- 规则约定：“发起质疑后，被质疑方必须强制展示自己当前的 2 张手牌。”
- 当前 `handleChallenge()`（`apps/server/src/rooms/match-room.ts` L580-636）在校验 `inferDeclareType(opponentPrivateState.handCards) === opponentPlayer.declaredType` 后，直接调用 `discardAllCardsForSeat()` 清空手牌并进入 `finishRound()`，既未向客户端下发被质疑方的两张手牌，也没有对应的展示 UI。
- 玩家只能看到文字总结“质疑成功/失败”，无法直观看到对方究竟拿了哪两张牌。

### 涉及文件
- `packages/shared/src/types/game/index.ts`（可扩展 `GameState` 或 `LastResolution`）
- `packages/shared/src/protocol/realtime/index.ts`（`server:game.challenge_result` 载荷）
- `apps/server/src/rooms/match-room.ts`（`handleChallenge` L580-636、`prepareNextRound` / `startActiveRound` 清理态）
- `apps/web/src/stores/connection.ts` / `apps/web/src/stores/game.ts`
- `apps/web/src/features/game/components/GameRoundResultModal.vue`（或牌桌对手展示区）

### 建议方案
1. **协议扩展（`packages/shared`）**：
   - 在 `LastResolution` 或 `GameState` 中新增可选的质疑展示结构（例如 `revealedChallengeCards?: { targetSeat: PlayerSeat; declaredType: DeclareType; handCards: string[]; isTruth: boolean } | null`），或扩展 `server:game.challenge_result` 事件并在状态快照内同步（保证断线重连后也可看到当轮结算信息）。
2. **服务端填充**：
   - 在 `handleChallenge()` 调用 `discardAllCardsForSeat(opponentPlayer.seat)` **之前**读取 `opponentPrivateState.handCards` 与 `opponentPlayer.declaredType`，写入上述展示结构随 `RoundSettled` 快照下发；下一回合 `prepareNextRound` / `startActiveRound` 时置为 `null`。
3. **前端展示**：
   - 在回合结算弹窗（或牌桌对手区）使用 `GameCard` 渲染被质疑方的 2 张明牌及其当时宣称的类型，明确说明“宣称与手牌一致/不符”。

### 验收标准
- 任一方发起质疑（无论成功或失败），双方在回合结算界面都能清晰看到被质疑方的 2 张明牌与宣称对比；
- 质疑方自己的未选牌不会被泄露；
- 进入下一回合后展示自动清除。

---

## 2.2 对局界面展示双方剩余质疑次数（`challengeCountLeft`）

### 现象与根因
- 规则约定每人每局拥有 2 次质疑机会，质疑失败消耗 1 次。
- 后端 `InGamePlayerState` 已同步 `challengeCountLeft`，且 `useGamePageViewModel.ts` 已计算 `localChallengeCount`，但当前主对局页 `GamePage.vue` 与 `GameActionPanel.vue` **均未渲染剩余质疑次数**（仅存在于未被引用的旧组件 `PlayerSeatPanel.vue` 中）。
- 当质疑次数耗尽后，“质疑”按钮会静默置灰，玩家不知道还剩几次以及为什么不能点。

### 涉及文件
- `apps/web/src/pages/GamePage.vue`（双方座位信息栏）
- `apps/web/src/features/game/components/GameActionPanel.vue`（质疑按钮文案或角标）
- `apps/web/src/features/game/composables/useGamePageViewModel.ts`（补充 `opponentChallengeCount` 暴露）

### 建议方案
1. 在 `GamePage.vue` 对手区与己方座位信息胶囊（`.game-page__seat-info`）旁增加简洁的质疑次数指标（如 `质疑 2/2` 或图标计数）；
2. 在 `GameActionPanel.vue` 的“质疑”按钮上显示剩余次数（如 `质疑 (${localChallengeCount})`），当次数为 `0` 时视觉提示更直观。

### 验收标准
- 双方界面均可实时看到自己和对手的剩余质疑次数（初始为 `2`）；
- 质疑成功时次数不变；质疑失败后立即减 `1`，降为 `0` 时按钮禁用且界面显示为 `0`。

---

## 2.3 弃牌堆公开具体牌面

### 现象与根因
- `README.md` 明确规定：“所有进入弃牌堆的牌均为公开信息，双方都可以查看。”
- 目前 `GameState`（`packages/shared/src/types/game/index.ts` L28-40）仅包含 `discardCount: number`，`MatchRoom`（`apps/server/src/rooms/match-room.ts` L160）虽在内存维护了 `private discardPile: string[]`，但未序列化下发。
- 前端 `GameUtilityModals.vue`（L107-121）打开“弃牌堆”弹窗后只能看到一个数字 `discardCount`，无法查看具体已弃牌面。

### 涉及文件
- `packages/shared/src/types/game/index.ts`（`GameState`）
- `apps/server/src/rooms/match-room.ts`（`serializeRoomState`、`initializeMatch`、`startRematch`、`drawCard`、`finishRound` 等同步 `discardCount` 处）
- `apps/web/src/services/realtime.ts`（`normalizeRoomState` 拷贝数组）
- `apps/web/src/features/game/composables/useGamePageViewModel.ts`
- `apps/web/src/pages/GamePage.vue` & `apps/web/src/features/game/components/GameUtilityModals.vue`

### 建议方案
1. 在 `GameState` 新增 `discardCards: string[]`（与 `discardCount` 保持一致；`normalizeRoomState` 中做浅拷贝兼容空数组）。
2. 服务端在 `serializeRoomState()` 或每次更新 `discardCount` 时同步写入 `discardCards: [...this.discardPile]`（`this.discardPile` 本身仅含已公开/已弃置的牌，无泄密风险；当牌库耗尽执行洗回时 `this.discardPile` 清空，`discardCards` 自动同步清空）。
3. 前端 `GameUtilityModals.vue` 弃牌堆弹窗保留总数展示，并在下方以响应式小网格用 `GameCard` 渲染全部已弃牌（按进入顺序或花色点数展示，空时显示“暂无弃牌”）。

### 验收标准
- 开牌、弃牌、质疑后打开“对局 → 弃牌堆”弹窗，可看到本局当前所有已进入弃牌堆的具体牌面，数量与 `discardCount` 一致；
- 未公开的手牌和未亮出的被弃手牌之外的信息不会混入；
- 牌堆抽空触发重洗后，弃牌堆弹窗清空归零。

---

## 2.4 规则说明与实际代码实现偏差收口（已确认并落地）

以下 3 处规则偏差已与产品侧拍板确认并同步至代码与 `RulesModalContent.vue`：

| 编号 | 规则项 | 已确认最终口径 | 落地情况 |
| :---: | :--- | :--- | :--- |
| **A** | 宣称与选牌节奏 | 保持两步分开：`DECLARE`（15s）→ `SELECT`（15s） | 已更新 `RulesModalContent.vue` 回合流程与超时文案 |
| **B** | 加注形式与上限 | 取消固定档位按钮，改用**横向滑动条浮层**自由加注（最低 `MIN_RAISE_AMOUNT = 1`，支持 `-`/`+` 微调与 `All-in`）；加注上限受双方筹码共同限制：`min(self.chips - diff, opponent.chips)` | 已更新 `packages/shared`、`MatchRoom.handleRaise`、`useGamePageViewModel.ts`、`GameActionPanel.vue` 与 `RulesModalContent.vue` |
| **C** | 跟注（Call）收尾 | 参考德州规则，跟注平额后**直接进入开牌阶段**（`resolveReveal()`） | 已更新 `MatchRoom.applyCall`，与 `RulesModalContent.vue` 文案保持一致 |

### 本阶段验收状态
- `packages/shared`、`apps/server`、`apps/web` 类型检查与打包通过；
- 联机脚本验证：Call 平额直接开牌、有效筹码上限校验、质疑亮牌与公开弃牌堆同步、剩余质疑次数扣减均通过。
