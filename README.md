# 诡牌（CunningCard）

这是一个具有创新性规则的双人对战扑克牌游戏。项目第一阶段以 H5 网页端为主，后续再逐步扩展到更多平台。

---

## 游戏规则

### 基础设定
1. 游戏使用一副完整的标准扑克牌，双方进行 1v1 对战。
2. 每位玩家在一局开始时拥有固定数量的筹码，当前暂定为 1000。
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
1. 正常大小顺序为：2 < 3 < 4 < ... < K < A。
2. 特殊规则：当且仅当 2 与 A 比较时，2 大于 A。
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
1. 所有进入弃牌堆的牌均为公开信息，双方都可以查看。
2. 牌库用尽时，将弃牌堆洗回牌库后继续游戏。

### 游戏结束规则
1. 任意一方筹码耗尽时，游戏结束。
2. 任意一方主动结束比赛时，视为该玩家认输，游戏结束。

---

## 网络游戏流程
1. 支持随机匹配、创建/加入房间，以及直接通过首页 **「AI 人机陪练」** 或房间页空位 **「+ 添加 AI 陪练」** 拉起内置均衡型 AI 对手（`诡牌 AI 陪练`）；房间满 2 位玩家并完成准备后开始游戏（人机陪练局不写入正式战绩与历史记录）。
2. 初始筹码当前设为 1000，后续可再调整。
3. 进入游戏后，按照上述游戏规则推进回合。
4. 下注筹码当前采用**横向滑动条浮层**设计：单次最低加注 `1` 筹码，支持 `-` / `+` 步进微调、`1/2 底池`、`All-in` 快捷预设以及双方有效筹码上限保护，点击「确认」即可完成加注。
5. 面对对手加注时，点击「跟注」即可直接进入开牌揭示与结算流程。
6. 游戏持续进行，直到满足结束条件后返回房间或确认再来一局。

---

## 技术选型

### 第一阶段目标
1. 第一阶段主攻 H5 网页端。
2. 技术选型优先满足以下要求：
   1. 技术栈足够新，不采用明显老旧的框架版本
   2. 实现难度适中，便于快速完成可玩的首版
   3. 能支撑 2D 棋牌游戏的表现、联机和状态同步

### 前端技术栈
1. 前端框架：Vue 3.5.16
2. 构建工具：Vite 8.x
3. 状态管理：Pinia 3.0.3
4. 2D 渲染层：PixiJS 8.17.1
5. 语言：TypeScript 5.9.2

### 后端技术栈
1. 运行时：Node.js 24.14.1 LTS
2. 实时联机框架：Colyseus 0.16.4
3. 数据库：PostgreSQL 18.3
4. ORM：Prisma 6.15.0
5. 包管理器：pnpm 10.x

### 部署与基础设施
1. 本地容器与部署工具：Docker
2. 反向代理与静态资源分发：Nginx
3. 第一阶段采用单体架构即可满足需求：
   1. 1 个前端 H5 应用
   2. 1 个 Node.js + Colyseus 服务
   3. 1 个 PostgreSQL 数据库

### 技术职责划分
1. Vue 负责页面壳层和业务界面，例如登录、匹配、房间、结算、弹窗和战绩页。
2. Pinia 负责管理全局状态，例如玩家信息、房间信息、连接状态和对局摘要。
3. PixiJS 负责牌桌区域渲染，例如发牌、翻牌、出牌高亮、筹码动画和倒计时表现。
4. Colyseus 负责房间、匹配、回合推进、超时处理、断线重连和权威结算。
5. PostgreSQL 和 Prisma 负责用户、对局记录、战绩和其他持久化数据。
6. Nginx 负责 HTTPS、反向代理和 WebSocket 转发。

### 本地开发工具
1. Git
2. VS Code
3. Node.js 24 LTS
4. pnpm
5. Docker Desktop
6. Google Chrome
7. Postman

### 本地开发环境建议
1. 开发系统：macOS 或 Windows 11
2. 前端默认开发端口：5173
3. 后端默认开发端口：2567
4. PostgreSQL 建议通过 Docker 容器启动
5. 一开始就区分 local、staging、production 三套环境

### 推荐环境变量
1. NODE_ENV
2. PORT
3. APP_URL
4. DATABASE_URL
5. JWT_SECRET
6. SESSION_SECRET
7. CORS_ORIGIN
8. LOG_LEVEL

### 选型结论
1. 第一阶段最终技术栈定为：
   1. Vue 3.5.16
   2. Vite 8.x
   3. Pinia 3.0.3
   4. PixiJS 8.17.1
   5. TypeScript 5.9.2
   6. Node.js 24.14.1 LTS
   7. Colyseus 0.16.4
   8. PostgreSQL 18.3
   9. Prisma 6.15.0
   10. pnpm 10.x
   11. Docker
   12. Nginx

---

## 本地安装与启动

### 环境要求
1. Node.js：推荐 `24.14.1 LTS`
2. pnpm：项目声明版本为 `10.33.0`
3. Docker Desktop：用于本地 PostgreSQL
4. Git
5. Chrome 或其他现代浏览器

当前项目是 pnpm workspace，包含：
1. `@cunning-card/web`
2. `@cunning-card/server`
3. `@cunning-card/shared`

`@cunning-card/shared` 的 package 入口指向 `dist/`，因此首次运行后端或前端前，需要先生成共享包产物。

### 安装 Node.js 与 pnpm
如果使用 `nvm`：

```bash
nvm install 24.14.1
nvm use 24.14.1
node --version
```

安装项目指定的 pnpm：

```bash
npm install -g pnpm@10.33.0
pnpm --version
```

### 安装项目依赖
在仓库根目录执行：

```bash
cd CunningCard
pnpm install
```

### 准备环境变量
```bash
cp .env.example .env
cp apps/server/.env.example apps/server/.env
```

默认本地数据库连接为：

```text
postgresql://postgres:postgres@localhost:5432/cunningcard
```

### 启动 PostgreSQL
```bash
docker compose -f infra/docker/docker-compose.dev.yml up -d
docker ps
```

`docker ps` 中应能看到 `cunningcard-postgres`，并且端口映射为 `5432->5432`。

如果 PostgreSQL 容器反复重启，先查看日志：

```bash
docker logs --tail 80 cunningcard-postgres
```

本项目的 PostgreSQL 18 compose 配置应将 volume 挂载到 `/var/lib/postgresql`。如果本地旧 volume 已用错误路径初始化过，可以清空本地开发库后重建：

```bash
docker compose -f infra/docker/docker-compose.dev.yml down -v
docker compose -f infra/docker/docker-compose.dev.yml up -d
```

### 初始化 Prisma
```bash
pnpm --filter @cunning-card/server prisma:generate
pnpm --filter @cunning-card/server prisma:migrate:dev
```

如只需要按当前 schema 同步本地库，也可以使用：

```bash
pnpm --filter @cunning-card/server prisma:push
```

### 构建共享包
```bash
pnpm --filter @cunning-card/shared build
```

这一步会生成 `packages/shared/dist/index.js`。如果缺少该文件，后端启动时会报类似错误：

```text
ERR_MODULE_NOT_FOUND: Cannot find module ... @cunning-card/shared/dist/index.js
```

### 启动开发服务
后端：

```bash
pnpm dev:server
```

后端默认地址：

```text
http://localhost:2567
```

前端：

```bash
pnpm dev:web
```

前端默认地址：

```text
http://localhost:5173
```

### 验证步骤
检查 PostgreSQL 容器：

```bash
docker ps
docker logs --tail 50 cunningcard-postgres
```

检查 HTTP 健康与数据库就绪探针：

```bash
curl http://localhost:2567/api/v1/health
curl http://localhost:2567/api/v1/ready
```

期望返回：

```json
{
  "success": true,
  "data": {
    "status": "ok"
  }
}
```

`/api/v1/ready` 正常时返回 `{ "status": "ready", "database": "ok" }`（数据库不可达时返回 HTTP `503`）。

运行服务端自动化单元测试（基于 `node:test` + `tsx`，位于 `apps/server/test/*.test.ts`，已与本地 Prisma 解耦，共 20 项用例）：

```bash
pnpm test
```

仓库根目录已接入 [ci.yml](./.github/workflows/ci.yml)，在 `main` / `dev` 分支推送或发起 PR 时自动执行 `shared build → prisma:generate → server build & test → web build`。

检查后端 TypeScript 构建：

```bash
pnpm build:server
```

检查前端 TypeScript 与 Vite 构建：

```bash
pnpm build:web
```

检查全部 workspace 构建：

```bash
pnpm build
```

### 常见问题
1. `P1001: Can't reach database server at localhost:5432`
   通常表示 PostgreSQL 容器未启动、正在重启，或端口被占用。先执行 `docker ps` 和 `docker logs --tail 80 cunningcard-postgres`。

2. `ERR_MODULE_NOT_FOUND ... @cunning-card/shared/dist/index.js`
   表示共享包未构建。执行 `pnpm --filter @cunning-card/shared build` 后再启动。

3. pnpm 自动切换版本失败
   项目声明 `pnpm@10.33.0`。如果本机全局 pnpm 版本不同且自动切换失败，优先执行 `npm install -g pnpm@10.33.0`，再重新运行项目命令。

---

## 项目结构

### 根目录结构
```text
CunningCard/
  apps/
    web/
    server/
  packages/
    shared/
  infra/
    docker/
    nginx/
  docs/
  tools/
  .env.example
  .gitignore
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  README.md
```

### 目录职责
1. `apps/web`
   H5 前端应用，负责页面展示、交互逻辑和牌桌渲染接入。
2. `apps/server`
   联机后端服务，负责房间管理、匹配、回合推进、权威结算和后续数据接入。
3. `packages/shared`
   前后端共享包，负责存放通用常量、枚举、协议定义和共享类型。
4. `infra/docker`
   存放本地开发和部署阶段使用的 Docker 相关配置。
5. `infra/nginx`
   存放反向代理、静态资源托管和 WebSocket 转发配置。
6. `docs`
   存放规则补充、协议文档、交互草图和其他项目文档。

### Web 端结构
```text
apps/web/
  public/
  src/
    assets/
    components/
    features/
    game/
    pages/
    router/
    services/
    stores/
    styles/
    utils/
    main.ts
```

1. `assets`
   放图片、纹理、音效等静态资源。
2. `components`
   放基础组件、布局组件和游戏领域组件。
3. `features`
   放业务功能模块，例如认证、规则弹窗和对局页面组合逻辑。
4. `game`
   放牌桌核心前端逻辑和后续 PixiJS 场景代码。
5. `pages`
   放页面级组件。
6. `router`
   放路由配置。
7. `services`
   放 HTTP 与 Colyseus 实时连接相关封装。
8. `stores`
   放 Pinia 全局状态。
9. `styles`
   放全局样式、变量和基础样式定义。
10. `utils`
    放通用工具函数。

### Server 端结构
```text
apps/server/
  prisma/
    schema.prisma
  src/
    app/
    config/
    modules/
      auth/
    rooms/
    schemas/
    services/
    main.ts
```

1. `prisma`
   放数据库模型定义和后续迁移相关内容。
2. `app`
   放服务启动和应用装配逻辑。
3. `config`
   放环境变量和配置读取逻辑。
4. `modules`
   放偏业务接口的模块，例如用户、战绩等。
5. `rooms`
   放 Colyseus 房间定义。
6. `schemas`
   放 Colyseus 状态同步结构。
7. `services`
   放 Prisma 等后端服务层封装。

### Shared 结构
```text
packages/shared/
  src/
    constants/
    enums/
    protocol/
      http/
      realtime/
    types/
      auth/
      game/
      records/
      room/
    index.ts
```

1. `constants`
   放共享常量，例如初始筹码、倒计时、下注配置等。
2. `enums`
   放共享枚举，例如回合阶段、操作类型、宣称类型等。
3. `protocol`
   放前后端消息协议定义。
4. `types`
   放共享 TypeScript 类型。
5. `index.ts`
   统一导出共享内容。

### 结构原则
1. 前端只负责展示和交互，不负责最终胜负判定。
2. 后端负责房间状态、回合推进和权威结算。
3. 共享包只放前后端都需要的协议、常量和类型，不放依赖浏览器或 Node 环境的具体实现。

---

> 生产环境一体化部署（`infra/docker/docker-compose.prod.yml` 与 `.env.production.example`）请查阅 [docs/deploy-prod.md](./docs/deploy-prod.md)；日常 Dev / Staging / Prod 环境切换、发版回滚与排障命令手册见 [docs/ops-runbook.md](./docs/ops-runbook.md)。

## 文档导航

### 文档分层
1. `README.md`
   项目总览文档，负责说明游戏规则、技术选型、项目结构和文档入口。
2. `docs/product-definition-v1.0.md`
   V1.0 产品定义文档，负责说明首发版本的定位、范围、页面范围和明确不做的内容。
3. `docs/account-system-v1.0.md`
   V1.0 账号体系文档，负责说明正式账号、游客系统、登录注册和升级规则。
4. `docs/game-flow-v1.0.md`
   V1.0 游戏流程文档，负责说明首页、房间、对局、规则页和异常流程。
5. `docs/data-records-v1.0.md`
   V1.0 数据与记录边界文档，负责说明哪些数据需要保留，哪些不进入长期记录。
6. `docs/data-model-v1.0.md`
   V1.0 数据模型文档，负责定义逻辑数据实体、字段含义和与数据库 schema 的关系。
7. `docs/protocol-realtime-v1.0.md`
   V1.0 实时协议文档，负责定义房间、对局、状态同步、错误和重连协议。
8. `docs/api-http-v1.0.md`
   V1.0 HTTP 接口文档，负责定义注册、登录、游客进入、退出和验证码等非实时接口。
9. `docs/frontend-structure-v1.0.md`
   V1.0 前端结构文档，负责定义主页面、弹窗页、对局浮层、页面区块和状态边界。
10. `docs/ui-system-v1.0.md`
   V1.0 UI 系统文档，负责定义统一配色、设计变量、可复用组件和样式约束。
11. `docs/shared-structure-v1.0.md`
   V1.0 Shared 结构文档，负责定义共享常量、枚举、类型和协议目录结构。
12. `docs/frontend-engineering-v1.0.md`
   V1.0 前端工程规范文档，负责定义组合式 API、渲染性能、H5 适配和资源加载等实现约束。
13. `docs/game-page-layout-v1.0.md`
   `GamePage` 单屏扑克牌桌高保真布局规范与当前实际对齐说明。
14. `docs/art-assets-spec-v1.0.md`
   美术资源命名、尺寸、目录结构及当前资源落地情况说明。
15. `docs/fix-plan/README.md`
   问题定位分类、各阶段修复/重构与功能交付记录（含本地多端口并存备忘）。
16. `docs/deploy-prod.md`
   生产环境容器化（Docker Compose + Nginx + WebSocket 反代）部署指南。
17. `docs/ops-runbook.md`
   Dev / Staging / Prod 环境隔离、发版回滚、数据库备份恢复与排障运维手册。

### 文档关系
1. 产品定义文档回答“V1.0 做什么、不做什么”。
2. 流程与账号文档回答“V1.0 如何让玩家进入、进行和完成一局游戏”。
3. 数据与模型文档回答“V1.0 需要保存什么数据，以及这些数据如何组织”。
4. 协议与接口文档回答“V1.0 的前后端如何通信”。
5. 后续数据库实现、接口设计和前端页面设计，都应以 `docs/` 中的文档为上位依据。
6. 前端结构文档用于承接产品流程文档与后续 UI 视觉设计。
7. UI 系统文档用于约束前端复用组件和统一样式体系。
8. Shared 结构文档用于统一前后端共享层的目录和类型边界。
9. 前端工程规范文档用于约束 H5 首发阶段的实现方式和性能边界。

### 当前建议阅读顺序
1. `README.md`
2. `docs/product-definition-v1.0.md`
3. `docs/account-system-v1.0.md`
4. `docs/game-flow-v1.0.md`
5. `docs/data-records-v1.0.md`
6. `docs/data-model-v1.0.md`
7. `docs/protocol-realtime-v1.0.md`
8. `docs/api-http-v1.0.md`
9. `docs/frontend-structure-v1.0.md`
10. `docs/ui-system-v1.0.md`
11. `docs/shared-structure-v1.0.md`
12. `docs/frontend-engineering-v1.0.md`
13. `docs/game-page-layout-v1.0.md`
14. `docs/art-assets-spec-v1.0.md`
15. `docs/fix-plan/README.md`
16. `docs/deploy-prod.md`
17. `docs/ops-runbook.md`

---
