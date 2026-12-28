# CunningCard 问题分类与分阶段修复计划

> 本文档组基于当前代码库只读摸底整理，用于指导后续分阶段修复与完善工作。不修改现有已跑通的业务架构，按优先级分 4 个阶段逐步推进，每阶段可独立开发与验收。

---

## 一、本机环境与启动备忘

### 1. 本机配置 vs 项目默认配置

| 项目 | 仓库默认 / 文档建议 | 当前本机实况 | 说明与注意事项 |
| :--- | :--- | :--- | :--- |
| **操作系统 / 架构** | 历史文档含 Windows 路径（`C:/Apps/...`）与 `.ps1` 脚本 | macOS Apple Silicon (`arm64`) | Prisma 引擎已包含 `darwin-arm64`，可直接运行 |
| **Node.js** | 推荐 `24.14.1 LTS` | `v26.3.1`（Homebrew） | `shared` / `server` / `web` 类型检查与启动均正常；非 LTS 需留意后续升级兼容 |
| **pnpm** | `packageManager: pnpm@10.33.0` | 全局 `11.8.0` | 目录内会自动使用缓存的 `10.33.0`；无网环境下如遇切换阻塞，可直接调用各包 `node_modules/.bin/` |
| **PostgreSQL** | `postgres:18-alpine`，映射 `5432` | 本机 `5432` 被 `city-pulse-db-1` 占用 | 当前使用临时容器 `cunningcard-postgres-alt` 映射 **`5434`** 并复用已有数据卷 `docker_cunningcard-postgres-data` |
| **Web 前端** | Vite 默认 `5173` | 本机 `5173` 被 `City-Pulse` 占用 | 当前以 `--port 5174 --strictPort` 运行于 **`5174`** |
| **Server 后端** | Express + Colyseus 默认 `2567` | **`2567`** 空闲 | 启动时通过环境变量传入 `CORS_ORIGIN=http://localhost:5174` 与 `5434` 数据库地址 |

### 2. 并存运行启动 / 停止命令（不改动仓库 `.env` 与 compose）

- **启动临时数据库**（若容器已存在则直接 `docker start cunningcard-postgres-alt`）：
  ```bash
  docker run -d --name cunningcard-postgres-alt \
    -e POSTGRES_DB=cunningcard \
    -e POSTGRES_USER=postgres \
    -e POSTGRES_PASSWORD=postgres \
    -p 5434:5432 \
    -v docker_cunningcard-postgres-data:/var/lib/postgresql \
    postgres:18-alpine
  ```
- **启动后端（`:2567`）**：
  ```bash
  cd apps/server && PORT=2567 APP_URL=http://localhost:5174 CORS_ORIGIN=http://localhost:5174 DATABASE_URL=postgresql://postgres:postgres@localhost:5434/cunningcard ./node_modules/.bin/tsx watch src/main.ts
  ```
- **启动前端（`:5174`）**：
  ```bash
  cd apps/web && ./node_modules/.bin/vite --port 5174 --strictPort
  ```
- **停止并清理临时数据库容器**（保留数据卷，不影响原 `cunningcard-postgres` 与 `City-Pulse`）：
  ```bash
  docker rm -f cunningcard-postgres-alt
  ```

---

## 二、问题分类总览

| 阶段 | 优先级 | 主题 | 问题数 | 是否修改 `packages/shared` | 当前状态 | 文档链接 |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Phase 1** | **P0** | 核心逻辑与结算 Bug（阻断性/数值错乱） | 4 | 否 | **已完成** | [phase-1-core-bugs.md](./phase-1-core-bugs.md) |
| **Phase 2** | **P1** | 核心玩法缺口、公开信息与规则文案对齐 | 4 | **是** | **已完成** | [phase-2-gameplay-rules.md](./phase-2-gameplay-rules.md) |
| **Phase 3** | **P2** | 房间健壮性、并发边界与鉴权安全加固 | 5 | 否 | **已完成** | [phase-3-stability-security.md](./phase-3-stability-security.md) |
| **Phase 4** | **P3** | 自动化测试、日志体验与工程化清理 | 4 | 否 | **已完成** | [phase-4-engineering-polish.md](./phase-4-engineering-polish.md) |
| **Phase 5** | **UI/UX** | 前端黑金扑克牌桌 UI 重构与双端布局验收 | - | 否 | **已完成** | 见下方 Phase 5 交付摘要 |
| **Phase 6** | **Feature** | 内置均衡型 AI 陪练对手与双入口接入 | - | **是** | **已完成** | 见下方 Phase 6 交付摘要 |
| **Phase 7** | **Audio** | 游戏音效、背景音乐与三端音量设置 | - | 否 | **已完成** | 见下方 Phase 7 交付摘要 |
| **Phase 8** | **Engineering** | 模块拆分、接口防刷限流、DB 探针与 CI | - | 否 | **已完成** | 见下方 Phase 8 交付摘要 |
| **Phase 9** | **UI/UX Polish** | 牌桌动效与心理博弈体验优化 | - | 否 | **已完成** | 见下方 Phase 9 交付摘要 |
| **Phase 11** | **Deploy** | 生产环境容器化与反向代理部署套件 | - | 否 | **已完成** | [deploy-prod.md](../deploy-prod.md) |

### Phase 5 交付摘要（黑金扑克牌桌 UI 重构）

- **氛围与公共视觉统一**：使用 `lounge_bg_gold.png` 替换偏紫的旧桌面背景，统一更新 `LandingPage`、`RoomPage`、`GamePage` 与 `global.css` / `AppButton.vue` 的黑金 + 深墨绿 VIP 休闲厅风格。
- **实体牌桌重构（`GamePage`）**：采用响应式 CSS 椭圆牌桌（深棕皮革边栏 + 金线内圈 + 墨绿绒面 + 中心水印），锁定 `100dvh` 无滚动；左侧陈列堆叠牌库与可点击公开弃牌堆，右侧展示对手行动提示气泡，避免与中央筹码区重叠。
- **筹码与桌位组件化**：新增 3D 矢量筹码组件 `PokerChipStack.vue` 与桌位铭牌组件 `GameSeatBadge.vue`（展示先手标识、剩余质疑次数宝石与倒计时环）；加注操作采用横向滑动条浮层（支持 `1/2 底池`、`All-in`、`-`/`+` 微调与单行确认按钮）。
- **双端实测验收**：已完成 `vue-tsc` + `vite build` 与桌面端（`1280x800`）、移动端（`390x844`）联机浏览器视觉与交互验收。

### Phase 6 交付摘要（内置均衡型 AI 陪练对手）

- **共享协议与类型**：在 `packages/shared` 为 `RoomPlayer` 扩展 `isBot?: boolean`，并在实时协议 `ClientEventMap` 中新增 `client:room.add_bot` 与 `client:room.remove_bot`。
- **AI 决策引擎与房间托管**：新增 `apps/server/src/rooms/ai-opponent.ts`（覆盖真实宣称+适度诈唬、`2 > A` 选牌权重、有效筹码上限内加注/过牌/跟注/质疑/弃牌，以及 4 选 2 手牌重构）；在 `MatchRoom` 接入 `withBot` 自动入座、等待期添删 AI 与席位锁/解锁、自动再来一局确认、空房清理，以及跳过 `MatchRecord` / `UserGameStats` 持久化。
- **前端双入口接入**：在 `LandingPage` 增加 `AI 人机陪练` 一键开房入口，在 `RoomPage` 对手空位增加 `+ 添加 AI 陪练` / `移除 AI` 控制，并在房间与整局结算浮层展示 `"人机陪练局 · 不计入正式战绩"` 标识。
- **测试与联机验收**：新增 `ai-opponent.test.ts` 与 `MatchRoom` AI 流程单测（服务端 4 套件 18/18 全过、`vue-tsc` + `vite build` 通过），并通过桌面端与移动端浏览器完整实测多回合 AI 对局及数据库零落盘校验。

### Phase 7 交付摘要（游戏音效、背景音乐与音量设置）

- **音频合成与覆写引擎**：新增 `apps/web/src/services/audio-engine.ts`（Web Audio 合成 17 种牌桌 SFX + 大厅/对局双场景爵士 BGM）与 `apps/web/src/stores/audio.ts`（`localStorage` 持久化、页面失焦暂停与首次交互解锁），支持在 `apps/web/src/assets/audio/` 放入 `bgm_*` / `sfx_*` 音频文件零代码自动覆盖。
- **三端统一调节界面与联动**：新增 `AudioSettingsPanel.vue` 与 `AudioSettingsModal.vue`，分别接入首页工具栏、房间页顶栏及对局页「设置」弹窗，并串联选牌/发牌/宣称/锁牌/下注/加注/弃牌/质疑/翻牌/胜负与倒计时滴答音效。

### Phase 8 交付摘要（工程化拆分、安全防护与 CI）

- **服务端解耦与防刷房**：将 `MatchRoom` 拆分出 `match-room.types.ts`、`match-persistence.ts`、`room-reconnect-manager.ts` 与 `room-bot-controller.ts`，注入 `MatchPersistenceGateway` 实现测试隔离，并在 `onJoin` 禁止同账号（`authId`）重复加入同一房间。
- **限流与可观测性**：新增零依赖内存限流器 `rate-limiter.ts`（覆盖 `/api/v1/auth` 变更与公开读取接口，超限返回 `429` + `Retry-After`），新增 `GET /api/v1/ready`（`SELECT 1` 检测 PostgreSQL 就绪状态）。
- **前端拆分与持续集成**：将 `connection.ts` 拆分为 `realtime-session.ts` 与 `realtime-room-binder.ts`，从 `GamePage.vue` / `LandingPage.vue` 抽出 `GameDeckDock.vue` 与 `AccountInfoModal.vue`；新增 `.github/workflows/ci.yml`，服务端 5 套件 `20/20` 测试（含 `rate-limiter.test.ts`）零 DB 错误通过。

### Phase 9 交付摘要（牌桌动效与心理博弈体验优化）

- **发牌与翻牌动效**：在 `GameHandRow.vue` 为新入手牌增加错峰发牌入场动画（`handCardDealIn`，`0ms` / `90ms`），在 `GameCard.vue` 为背面翻正面过渡增加 3D 翻牌揭示动画（`gameCardFlipReveal`，`420ms`）。
- **筹码与奖池反馈**：在 `GameTableCenter.vue` 为双方下注筹码胶囊增加独立入场/退场过渡动画，并在底池 `potAmount` 增加时触发金色脉冲反馈（`potTrayPulse`）。
- **心理博弈交互强化**：在 `GameUtilityModals.vue` 为公开弃牌堆增加**记牌统计与筛选**（`上等牌 8-A：已弃 X / 剩 Y` 共 28 张、`下等牌 2-7：已弃 X / 剩 Y` 共 24 张，支持按全部/上等/下等筛选）；在 `GameActionPanel.vue` 增加轻量**质疑风险确认浮层**（展示对手宣称、赔率收益/惩罚提示并确认）；在 `GamePage.vue` 加入质疑桌面高光脉冲，在 `GameRoundResultModal.vue` 与 `realtime-room-binder.ts` 支持点击跳过单回合结果弹窗并将含质疑揭示的展示延长至 `4.2s`。

### Phase 11 交付摘要（生产环境容器化与反向代理部署套件）

- **同源 WebSocket 推导**：更新 `apps/web/src/services/realtime.ts` 的 `getRealtimeServerUrl()`，当生产构建显式设置 `VITE_WS_BASE_URL=""` 时在运行时按 `window.location` 自动推导同源 `ws://` / `wss://` 地址，本地开发缺省仍保留 `ws://localhost:2567`。
- **容器与反代编排**：新增 `.dockerignore`、`infra/docker/Dockerfile.server`（多阶段 Node 24 Alpine 构建、非 root `node` 用户、`prisma migrate deploy` 启动入口与 `/api/v1/ready` 健康检查）、`infra/docker/Dockerfile.web`（Nginx `1.27-alpine` 静态托管）、`infra/docker/nginx.conf`（SPA 回退、Gzip、`/api/` 与 `/matchmake/` 及 WebSocket 代理）、`infra/docker/docker-compose.prod.yml`（`postgres:18-alpine` + `server` + `web`）、`.env.production.example` 与 [deploy-prod.md](../deploy-prod.md)。
- **全链路实测与加固**：已完成 `docker-compose.prod.yml` 隔离容器构建启动验收（`postgres` / `server` / `web` 全部 `healthy`，`prisma migrate deploy` 正常建表，Nginx HTTP/SPA/WebSocket 与 Phase 9 桌面端 `1280x800` 及移动端 `390x844` 全流程通过），并修复 `Dockerfile.server` 运行态拷贝 Prisma CLI 及 `apps/server` 可配置 `TRUST_PROXY`。
- **HTTPS 发布套件**：新增 `infra/docker/Caddyfile`、`infra/docker/docker-compose.https.yml`（自动 Let's Encrypt 证书并收敛 `web` 端口）与 `infra/nginx/cunningcard.https.conf.example`（宿主机 Nginx + Certbot 模板）；`nginx.conf` 保持透传上层 `X-Forwarded-Proto`。

---

## 三、执行顺序与通用约束

1. **推荐执行顺序**：`Phase 1` → `Phase 2` → `Phase 3` → `Phase 4`。
   - 先修掉筹码结算、全下退注、战绩时间戳与弹窗遮挡等 P0 缺陷，确保主流程数值与体验正确；
   - 再补齐质疑亮牌、剩余质疑次数、公开弃牌堆，并拍板规则文档与代码的差异；
   - 随后收口断线并发、房态校验与 Colyseus/HTTP 鉴权边界；
   - 最后沉淀自动化测试、清理孤立组件与文档路径，并评估 PixiJS 与部署配置。
2. **共享包构建提示**：凡改动 `packages/shared` 下的协议、枚举或常量后，必须重新执行共享包构建生成 `packages/shared/dist/`，再重启或构建前后端。
3. **不引入未确认的新依赖**：如 Phase 4 考虑引入测试框架（如 `vitest`）或直接采用 Node 内置 `node:test`，需提前确认后再实施。
4. **每阶段独立验收**：每完成一个阶段后，需执行对应类型检查（`shared` / `server` / `web`）及清单中列出的端到端/回归验证项。
