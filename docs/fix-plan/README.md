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
