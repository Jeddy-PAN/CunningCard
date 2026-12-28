# 诡牌（CunningCard）

一款围绕**牌型宣称、心理诈唬与风险质疑**设计的双人对战 H5 扑克牌游戏，支持桌面端与移动端浏览器直玩、好友开房联机与内置 AI 人机陪练。

> **在线体验（公网试玩）**：[http://47.238.111.182:8080](http://47.238.111.182:8080)
> （免注册点击「游客进入」即可开局体验 AI 陪练或创建/加入 1v1 好友房；后续绑定域名并开启 HTTPS 后将在此更新地址。）

---

## 当前项目状态与核心特性

项目已完成 **V1.0 核心闭环、黑金扑克牌桌 UI 重构、AI 陪练、音效系统、工程模块化加固与生产容器化部署**，并已进入可对外试玩状态：

- **完整对局与权威结算**：Colyseus 权威状态机驱动宣称、暗选、轮流下注、短筹码全下退注、`2 > A` 特殊比牌、质疑强制亮牌与 4 选 2 重构、断线重连与超时托管。
- **内置均衡型 AI 陪练**：首页一键开房或房间空位随时添加/移除 `诡牌 AI 陪练`，支持完整多回合对局与再来一局（不写入正式战绩）。
- **黑金 VIP 扑克牌桌 UI**：桌面端（`1280x800`）与移动端（`390x844`）单屏自适应椭圆绒面牌桌、3D 矢量筹码堆、横向滑动条加注浮层（含 `1/2 底池`、`All-in`、有效筹码上限保护）。
- **动效与心理博弈体验**：错峰发牌入场、3D 翻牌揭示、下注/底池脉冲反馈、质疑风险确认浮层、可点击跳过的回合结算弹窗，以及公开弃牌堆**上/下等牌记牌统计与筛选**。
- **Web Audio 音效与 BGM**：内置 17 种合成牌桌 SFX 与大厅/对局双场景爵士 BGM，首页/房间/对局三端统一音量与静音设置（`localStorage` 持久化，支持放入音频文件自动覆写）。
- **账号、安全与工程化**：支持游客进入、正式账号注册/登录/升级/找回密码与图形验证码；内置 HTTP 限流（`429` + `Retry-After`）、同账号防重复入房、`/api/v1/health` 与 `/api/v1/ready` 探针、GitHub Actions CI（服务端 5 套件 **20 项单测**）。
- **生产部署套件**：已提供 Docker Compose（PostgreSQL 18 + Node 24/Colyseus + Nginx）一体化部署、Caddy 自动 HTTPS 叠加编排与宿主机 Nginx + Certbot 模板（已通过隔离容器构建与双端 E2E 验收）。

---

## 游戏截图预览

<table>
  <tr>
    <th width="42%">大厅首页（桌面端）</th>
    <th width="58%">黑金椭圆牌桌（桌面端）</th>
  </tr>
  <tr>
    <td align="center"><img src="./docs/assets/screenshots/landing.png" alt="诡牌大厅首页" /></td>
    <td align="center"><img src="./docs/assets/screenshots/table-desktop.png" alt="桌面端对局牌桌" /></td>
  </tr>
</table>

<table>
  <tr>
    <th width="50%">AI 人机陪练（移动端）</th>
    <th width="50%">滑动条加注浮层（移动端）</th>
  </tr>
  <tr>
    <td align="center"><img src="./docs/assets/screenshots/table-mobile-ai.png" alt="移动端 AI 对局" width="300" /></td>
    <td align="center"><img src="./docs/assets/screenshots/table-mobile-raise.png" alt="移动端滑动条加注" width="300" /></td>
  </tr>
</table>

---

## 游戏规则

### 基础设定
1. 游戏使用一副完整的标准扑克牌，双方进行 1v1 对战。
2. 每位玩家在一局开始时拥有固定数量的筹码，默认 `1000`。
3. 第一回合开始前，双方各获得 2 张手牌，且手牌不向对方展示。
4. 第一回合先手随机决定；从第二回合开始，由上一回合的输家先手。
5. 每回合开始时，系统自动向双方各收取 1 点底注。

### 牌型宣称
1. 牌面 2-7 称为下等牌，8-A 称为上等牌。
2. 每回合开始时，双方需要同时宣称自己当前两张手牌的类型：
   1. 双上等
   2. 一上一下
   3. 双下等
3. 宣称可以真实，也可以虚报。

### 牌面大小
1. 正常大小顺序为：`2 < 3 < 4 < ... < K < A`。
2. 特殊规则：当且仅当 `2` 与 `A` 比较时，`2` 大于 `A`。
3. 相同点数不比较花色，视为平局。

### 回合流程
1. 回合开始时，双方手牌应为 2 张。
2. 双方依次通过 **宣称（15 秒）→ 选牌（15 秒）** 两个同步阶段完成准备（协议同时兼容合并提交事件）：
   1. 宣称阶段：提交自己的手牌类型
   2. 选牌阶段：从当前 2 张手牌中暗选 1 张，作为本回合用于比大小的牌
   3. 该已选牌在本回合内锁定，下注阶段不能更换。
3. 若玩家在宣称或选牌阶段超时，系统按概率自动处理：
   1. 60% 概率按真实情况宣称
   2. 40% 概率按不真实情况宣称
   3. 系统自动选择 1 张牌作为本回合出牌
4. 完成宣称和选牌后，进入轮流下注阶段。

### 下注阶段
1. 下注为轮流进行，不是同步行为。
2. 当双方当前下注额持平，且轮到某位玩家行动时，该玩家可以选择：
   1. 过牌
   2. 加注（单次最低 `1` 筹码；上限受双方有效剩余筹码约束，即 `min(己方剩余筹码 - 跟注差额, 对手剩余筹码)`）
   3. 质疑
   4. 弃牌
3. 当某位玩家当前下注额落后于对方，且轮到自己行动时，该玩家可以选择：
   1. 跟注（补齐差额后，**直接进入开牌比大小阶段**；若触发短筹码全下且存在超额未匹配下注，系统自动退还多余筹码）
   2. 加注（具体上限同样受双方有效剩余筹码约束）
   3. 弃牌
   4. 质疑（需在仍有剩余质疑次数且对方已宣称时触发）
4. 当双方在平注状态下轮流选择过牌且不再加注时，同样进入开牌比大小阶段。
5. 若玩家在下注阶段超时：
   1. 若当前允许过牌，则系统自动过牌
   2. 若当前需要回应对方下注，则系统自动弃牌

### 普通开牌结算
1. 当双方下注持平且都不再加注时，双方公开各自本回合暗选的那张牌。
2. 双方仅比较本回合已选的牌，不比较未选的手牌。
3. 牌面较大的一方获得本回合全部奖池。
4. 若双方牌面相同，则双方退回本回合各自已下注的筹码。
5. 回合结算后：
   1. 双方已选牌进入弃牌堆
   2. 双方未选牌保留在手中
   3. 双方各补 1 张牌，使手牌恢复为 2 张

### 弃牌结算
1. 若一方在下注阶段选择弃牌，则另一方直接获得本回合全部奖池。
2. 弃牌结算后：
   1. 双方已选牌进入弃牌堆
   2. 双方未选牌保留在手中
   3. 双方各补 1 张牌，使手牌恢复为 2 张

### 质疑规则
1. 每位玩家每局拥有 2 次质疑机会。
2. 质疑成功不消耗次数，质疑失败才消耗 1 次。
3. 发起质疑后，被质疑方必须强制展示自己当前的 2 张手牌。

### 质疑成功结算
1. 若被质疑方的宣称与实际手牌不符，则质疑成功。
2. 质疑成功时：
   1. 质疑成功者获得本回合全部奖池
   2. 被质疑方还需额外赔付“质疑方本回合已下注金额的 1 倍”
   3. 例如双方本回合都已下注 10，则质疑成功者总共获得奖池 20，加上额外赔付 10
3. 由于被质疑方的两张手牌都已暴露，该玩家本回合当前 2 张手牌全部弃置。
4. 被质疑方下一回合直接重新获得 2 张新手牌。
5. 质疑成功后，质疑方本回合已选牌照常弃置，未选牌保留，并在下一回合补至 2 张手牌。

### 质疑失败结算
1. 若被质疑方的宣称与实际手牌一致，则质疑失败。
2. 质疑失败时：
   1. 被质疑方获得本回合全部奖池
   2. 质疑方失去自己本回合已下注的筹码，该部分筹码归被质疑方
   3. 质疑方消耗 1 次质疑机会
3. 由于被质疑方的两张手牌都已暴露，该玩家本回合当前 2 张手牌全部弃置。
4. 被质疑方下一回合获得随机 4 张牌，并可从中选择 2 张作为下一回合手牌。
5. 未被选中的另外 2 张牌回到牌库并重新洗入。
6. 质疑失败后，质疑方自己的手牌不展示，但本回合已选牌仍进入弃牌堆，未选牌保留，并在下一回合补至 2 张手牌。

### 弃牌堆与牌库
1. 所有进入弃牌堆的牌均为公开信息，双方都可以查看（对局弹窗内含上/下等牌记牌统计与筛选）。
2. 牌库用尽时，将弃牌堆洗回牌库后继续游戏。

### 游戏结束规则
1. 任意一方筹码耗尽时，游戏结束。
2. 任意一方主动结束比赛时，视为该玩家认输，游戏结束。

### 在线联机流程
1. 支持随机匹配、创建/加入房间，以及通过首页 **「AI 人机陪练」** 或房间空位 **「+ 添加 AI 陪练」** 拉起内置均衡型 AI 对手（`诡牌 AI 陪练`）；人机陪练局不写入正式战绩与历史记录。
2. 房间满 2 位玩家并完成准备后开始游戏。
3. 下注加注采用**横向滑动条浮层**：最低加注 `1` 筹码，支持 `-` / `+` 微调、`1/2 底池`、`All-in` 快捷预设及双方有效筹码上限保护。
4. 面对对手加注时，点击「跟注」即可直接进入开牌揭示与结算流程。
5. 整局结束后可一键返回大厅或发起「再来一局」。

---

## 技术栈与架构

| 层级 | 技术选型 | 职责说明 |
| :--- | :--- | :--- |
| **前端 (`@cunning-card/web`)** | Vue 3.5 / Vite 8 / Pinia 3 / TypeScript 5.9 | 页面壳层、黑金响应式牌桌（CSS + SVG 筹码 + 卡牌动画）、Web Audio 音效/BGM |
| **渲染预留** | PixiJS 8.17 | 依赖已接入，预留给后续逐帧粒子或复杂牌桌动效 |
| **后端 (`@cunning-card/server`)** | Node.js 24 LTS / Express 5 / Colyseus 0.16 | HTTP 鉴权接口、内存限流、探针、权威实时房间与 AI 托管引擎 |
| **数据层** | PostgreSQL 18 / Prisma 6.15 | 用户账号、对局记录（`MatchRecord`）与战绩统计（`UserGameStats`） |
| **共享包 (`@cunning-card/shared`)** | TypeScript | 前后端统一常量、枚举、HTTP/WebSocket 协议与类型定义 |
| **部署与 CI** | Docker Compose / Nginx 1.27 / Caddy 2 / GitHub Actions | 同源反代与 WebSocket 转发、可选自动 HTTPS、推送/PR 自动构建与单测 |

### 关键环境变量

| 变量 | 用途 |
| :--- | :--- |
| `NODE_ENV` / `PORT` | 运行模式（`development` / `production`）与后端端口（默认 `2567`） |
| `DATABASE_URL` | PostgreSQL 连接串 |
| `JWT_SECRET` | 登录鉴权签名密钥（`production` 下禁止使用默认占位值） |
| `APP_URL` / `CORS_ORIGIN` | 前端访问源地址（需与浏览器地址协议、域名/IP、端口完全一致） |
| `COOKIE_SECURE` | HTTPS 下设为 `true`；纯 HTTP 内网/IP 试玩设为 `false` |
| `TRUST_PROXY` | 反向代理跳数（生产内部 Nginx 默认 `1`；Caddy HTTPS 叠加编排默认 `2`） |
| `WEB_PORT` | 生产基础编排对外端口（默认 `8080`） |
| `DOMAIN` / `ACME_EMAIL` | 启用 `docker-compose.https.yml` 自动申请 Let's Encrypt 证书时必填 |

---

## 本地安装与启动

### 环境要求
1. Node.js：推荐 `24.14.1 LTS`
2. pnpm：项目声明版本为 `10.33.0`
3. Docker Desktop：用于本地 PostgreSQL
4. Git 与现代浏览器

当前项目是 pnpm workspace，包含 `@cunning-card/web`、`@cunning-card/server`、`@cunning-card/shared`。`@cunning-card/shared` 的入口指向 `dist/`，首次运行前需先构建共享包。

### 1. 安装依赖与准备环境变量

```bash
pnpm install
cp .env.example .env
cp apps/server/.env.example apps/server/.env
```

默认本地数据库连接：`postgresql://postgres:postgres@localhost:5432/cunningcard`

### 2. 启动 PostgreSQL 并初始化 Prisma

```bash
docker compose -f infra/docker/docker-compose.dev.yml up -d
pnpm --filter @cunning-card/server prisma:generate
pnpm --filter @cunning-card/server prisma:migrate:dev
```

*(若本地 `5432` / `5173` 被其他项目占用，可参考 [docs/ops-runbook.md](./docs/ops-runbook.md) 的多项目并存模式。)*

### 3. 构建共享包并启动开发服务

```bash
pnpm --filter @cunning-card/shared build
pnpm dev:server   # 默认 http://localhost:2567
pnpm dev:web      # 默认 http://localhost:5173
```

### 4. 验证与构建检查

```bash
# HTTP 健康与数据库就绪探针
curl http://localhost:2567/api/v1/health
curl http://localhost:2567/api/v1/ready

# 服务端自动化单元测试（基于 node:test + tsx，20 项用例）
pnpm test

# 全工作区构建
pnpm build:server
pnpm build:web
pnpm build
```

仓库已接入 [.github/workflows/ci.yml](./.github/workflows/ci.yml)，推送或发起 PR 至 `main` / `dev` 分支时自动执行 `shared build → prisma:generate → server build & test → web build`。

### 常见问题
1. `P1001: Can't reach database server at localhost:5432`：检查 PostgreSQL 容器是否启动、端口是否被占用，可查看 `docker logs --tail 80 cunningcard-postgres`。
2. `ERR_MODULE_NOT_FOUND ... @cunning-card/shared/dist/index.js`：先执行 `pnpm --filter @cunning-card/shared build`。
3. PostgreSQL 18 挂载路径变更报错：本机旧卷若按旧路径初始化，可执行 `docker compose -f infra/docker/docker-compose.dev.yml down -v` 后重新 `up -d`。
4. pnpm 版本切换阻塞：如本机全局版本与 `pnpm@10.33.0` 不一致，建议 `npm install -g pnpm@10.33.0`。

---

## 生产部署与运维

- **一键部署（基础 HTTP / IP 试玩）**：
  ```bash
  cp .env.production.example .env.production
  # 编辑密钥、APP_URL、CORS_ORIGIN、COOKIE_SECURE 后执行：
  docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d --build
  ```
- **一键部署（域名 + Caddy 自动 HTTPS）**：叠加 `-f infra/docker/docker-compose.https.yml`。
- 完整部署指南、低内存防 OOM 构建、宿主机 Nginx + Certbot 模板见 [docs/deploy-prod.md](./docs/deploy-prod.md)。
- Dev / Staging / Prod 环境隔离、日常发版、回滚、数据库备份恢复与磁盘清理见 [docs/ops-runbook.md](./docs/ops-runbook.md)。

---

## 项目结构

```text
CunningCard/
  .github/workflows/ci.yml      # GitHub Actions CI 门禁
  apps/
    web/                        # Vue 3 + Vite H5 前端
    server/                     # Express + Colyseus + Prisma 后端与单测
  packages/
    shared/                     # 共享常量、枚举、协议与类型
  infra/
    docker/                     # Dev/Prod/HTTPS Compose、Dockerfile、Caddyfile、nginx.conf
    nginx/                      # 宿主机 Nginx + Certbot 参考模板
  docs/                         # 产品、规则、协议、布局、部署与运维文档
    assets/screenshots/         # README 展示截图（已由 .dockerignore 排除）
    fix-plan/                   # 各阶段修复、重构与功能交付记录
  tools/                        # 辅助脚本
  .env.example                  # 本地开发环境变量示例
  .env.production.example       # 生产环境变量示例
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  README.md
```

### 结构原则
1. 前端只负责展示与交互，不负责最终胜负判定。
2. 后端负责房间状态、回合推进和权威结算。
3. 共享包只放前后端都需要的协议、常量和类型，不放依赖浏览器或 Node 环境的具体实现。

---

## 文档导航

### 文档分层
1. `README.md`：项目总览、当前状态、在线体验、截图、规则与快速上手入口。
2. `docs/product-definition-v1.0.md`：V1.0 产品定义与范围边界。
3. `docs/account-system-v1.0.md`：正式账号、游客系统、登录注册与升级规则。
4. `docs/game-flow-v1.0.md`：首页、房间、对局、规则页与异常流程。
5. `docs/data-records-v1.0.md`：数据留存与长期记录边界。
6. `docs/data-model-v1.0.md`：逻辑数据实体与数据库 schema 关系。
7. `docs/protocol-realtime-v1.0.md`：房间、对局、状态同步、错误与重连实时协议。
8. `docs/api-http-v1.0.md`：账号、验证码、健康/就绪探针与限流错误码 HTTP 接口定义。
9. `docs/frontend-structure-v1.0.md`：前端页面、弹窗、浮层与状态边界。
10. `docs/ui-system-v1.0.md`：统一配色、设计变量与可复用组件规范。
11. `docs/shared-structure-v1.0.md`：共享包常量、枚举、类型与协议目录结构。
12. `docs/frontend-engineering-v1.0.md`：组合式 API、渲染性能、H5 适配与资源加载约束。
13. `docs/game-page-layout-v1.0.md`：`GamePage` 单屏扑克牌桌高保真布局规范与对齐说明。
14. `docs/art-assets-spec-v1.0.md`：美术资源命名、尺寸、目录结构与落地清单。
15. `docs/fix-plan/README.md`：各阶段问题修复、UI 重构、AI、音效与工程化交付记录。
16. `docs/deploy-prod.md`：生产环境容器化（Docker Compose + Nginx + Caddy/HTTPS）部署指南。
17. `docs/ops-runbook.md`：Dev / Staging / Prod 环境隔离、发版回滚、数据库备份恢复与排障手册。

---
