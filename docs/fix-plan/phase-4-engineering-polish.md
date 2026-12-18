# Phase 4：P3 工程化、测试、清理与后续演进清单

- **目标**：建立最小自动化测试基线、修复轻量体验瑕疵、清理孤立代码与失真文档路径，并明确非阻塞演进项的决策方向。
- **前置依赖**：Phase 1 ~ Phase 3 核心逻辑稳定后执行。

---

## 4.1 补齐最小自动化测试

### 现象与根因
- 目前整个 Monorepo 没有任何自动化测试脚本或用例文件，规则重构或协议改动只能依赖人工双开浏览器手测，极易引入回归。

### 涉及范围
- 根目录与各子包 `package.json`（新增 `test` 脚本）
- 优先覆盖以下 3 类用例：
  1. **规则纯函数单元测试**：`compareCards`（含 `2 > A` 特例、相同点数平局、其余大小顺序）、`inferDeclareType`、牌库抽空后从 `discardPile` 洗回逻辑（建议把 `match-room.ts` 中的纯函数抽离到独立工具模块便于单测）；
  2. **对局状态机集成测试**：开局扣底注、宣称 → 选牌 → 下注、过牌开牌、短筹码全下退差额、质疑成功/失败及 4 选 2 补牌、超时自动处理、断线重连恢复；
  3. **Auth HTTP 冒烟测试**：验证码校验、注册/登录/游客/升级/改密/找回密码主路径及异常参数返回。

### 建议方案
- **注意依赖约束**：Node.js 原生支持 `node:test` + `node:assert/strict`（无需引入新依赖）；若团队希望使用 `vitest` 统一覆盖 Vue/TS，**动手前须先确认是否允许引入新依赖**。

### 验收标准
- 仓库具备一键运行测试命令（如 `pnpm test` 或包级测试命令），核心牌局规则与状态机关键路径均有断言覆盖并全部通过。

---

## 4.2 对局日志体验修复

### 现象与根因
1. **Vue `:key` 重复冲突**：`GameUtilityModals.vue`（`apps/web/src/features/game/components/GameUtilityModals.vue` L100）使用 `v-for="entry in logEntries" :key="entry"`。多回合中完全相同的日志文本（如多次出现“新回合已开始。”“对方过牌。”）会导致 Vue key 重复警告及列表复用异常。
2. **日志容量过小**：`useGameStore.pushLog()`（`apps/web/src/stores/game.ts` L97-99）仅保留最近 `8` 条日志，一局稍长就无法回看前几回合关键事件。

### 涉及文件
- `apps/web/src/stores/game.ts`（L18、L97-99、L135）
- `apps/web/src/features/game/components/GameUtilityModals.vue`（L13、L100-102）

### 建议方案
- 将 `latestLogEntries` 元素结构从 `string` 调整为 `{ id: number; text: string }`（或带格式化时间 `{ id, time, text }`），`pushLog` 使用递增序号作唯一 `id`，上限放宽至 `50` ~ `100` 条；`GameUtilityModals.vue` 改用 `:key="entry.id"`。

### 验收标准
- 多回合对局打开“对局记录”弹窗，控制台无 duplicate key 警告，且能追溯最近数十条关键动作。

---

## 4.3 孤立组件与文档失真路径清理

### 现象与根因
1. **未使用的历史组件**：全仓搜索未发现任何文件引用以下 3 个组件，属于早期布局迭代遗留：
   - `apps/web/src/components/game/PlayerSeatPanel.vue`
   - `apps/web/src/components/game/GameActionButton.vue`
   - `apps/web/src/features/game/components/GamePlayerCard.vue`
2. **文档内 Windows 绝对路径失效**：
   - `docs/README.md`（L7-29）使用了 `(/C:/Apps/CunningCard/docs/...)`；
   - `apps/web/README.md`（L52-56）使用了 `(C:/Apps/CunningCard/...)`。
   - 在 macOS / Linux 或 GitHub 网页浏览时上述链接全部失效。
3. **空占位文件评估**：`apps/web/src/game/index.ts` 与 `apps/web/src/utils/index.ts` 仅含 `export {}`。

### 建议方案
1. 确认上述 3 个孤立组件不再复用后直接删除，或在确定保留时移入对应业务说明；
2. 将 `docs/README.md` 与 `apps/web/README.md` 中的绝对路径统一替换为相对路径（如 `./product-definition-v1.0.md`、`../../README.md`）。

### 验收标准
- 所有文档内 Markdown 链接在本机与仓库根目录下均可正常跳转；
- 无多余死代码残留，前端构建产物干净。

---

## 4.4 非 V1.0 阻塞的后续演进评估

以下事项不属于当前线上缺陷，但会影响项目长期演进与打包体积，建议单独立项确认后再推进：

1. **PixiJS 渲染层（`pixi.js@8.17.1`）去留**：
   - 当前 `apps/web/package.json` 已安装 `pixi.js`，但 `apps/web/src/game/index.ts` 仍为空且所有牌桌 UI 均用 Vue DOM + CSS 完成。
   - **决策点**：若 V1.0 暂不引入 Canvas 逐帧发牌/筹码动画，可评估是否暂从依赖中移除以缩小构建包；若规划接入 PixiJS，需明确牌桌层与 DOM 操作层的交互边界（对齐 `docs/frontend-engineering-v1.0.md`）。
2. **自定义加注交互升级（已提前完成基础滑条）**：
   - Phase 2 已将加注交互升级为横向筹码滑动条浮层（支持最低 `1` 筹码、`-`/`+` 微调、All-in 与双方有效筹码上限）；后续若需追求 `README.md` 早期设想的弧形轨道视觉，可在不改动协议的前提下按需替换组件外观。
3. **生产部署与运维配置**：
   - 补全 `infra/nginx/` 下的反向代理（HTTP `/api` + WebSocket `/` 升级转发 + 静态资源缓存）配置；
   - **已落地**：`apps/server/src/config/env.ts` 已新增生产环境密钥检查，当 `NODE_ENV === "production"` 且 `JWT_SECRET` 仍为默认值或为空时阻止启动。

---

## 本阶段落地状态

- **4.1 自动化测试**：基于 Node 原生 `node:test` + `tsx` 新增 `apps/server/test/game-rules.test.ts`、`auth-service.test.ts`、`match-room.test.ts`（覆盖 12 项单测与状态机核心流程），并在 `package.json` 添加 `test` 脚本；
- **4.2 对局日志修复**：`apps/web/src/stores/game.ts` 与 `GameUtilityModals.vue` 改用自增 `id` 作 `:key`，保留上限提升至 `60` 条；
- **4.3 清理与路径修复**：删除 3 个孤立旧组件（`PlayerSeatPanel.vue`、`GameActionButton.vue`、`GamePlayerCard.vue`），将 `docs/README.md` 与 `apps/web/README.md` 中的 Windows 绝对路径替换为相对路径；
- **4.4 待后续前端重构/部署期拍板项**：`pixi.js` 去留与 `infra/nginx/` 生产代理配置保留至后续前端重构及发布阶段处理。
