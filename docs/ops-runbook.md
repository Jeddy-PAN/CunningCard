# CunningCard 运维与环境切换手册（Dev / Staging / Prod）

本文档汇总 **开发（Dev）→ 测试/预发（Test/Staging）→ 生产（Prod）** 三套环境的隔离规范与可直接复制执行的日常运维命令。首次上线配置与 HTTPS 模板细节请配合 [deploy-prod.md](./deploy-prod.md) 使用。

---

## 一、环境隔离矩阵

**核心原则：分支、环境变量、数据库卷三者彻底分开，开发与测试绝不直连生产库。**

| 维度 | 开发环境（Dev） | 测试 / 预发环境（Test / Staging） | 生产环境（Prod） |
| :--- | :--- | :--- | :--- |
| **运行位置** | 本地开发机 | GitHub Actions CI + 本地临时容器 | 云服务器（Docker Compose） |
| **Git 分支** | `dev`（或特性分支） | `dev` 推送 / PR | **`main`**（仅接受从 `dev` 快进合并） |
| **环境变量** | `.env` / `apps/server/.env` | CI 隔离环境 / 临时 `staging.env`（放仓库外） | 服务器 `.env.production`（仅存服务器，不入库） |
| **默认端口** | Web `5173`（或 `5174`）/ API `2567` / DB `5432`（或 `5434`） | 临时 Web `8080`（按需） | HTTP `8080`（或 HTTPS `80`/`443`） |
| **数据库卷** | 本地 dev 卷（`cunningcard-postgres` / `cunningcard-postgres-alt`） | 独立项目卷（测完即 `down -v` 清理） | 云端 `cunningcard_pg_data`（严禁误删） |

---

## 二、开发环境（Dev）进入、校验与停止

### 1. 标准模式（端口空闲：`5432` / `5173` / `2567`）

```bash
# 启动开发数据库
docker compose -f infra/docker/docker-compose.dev.yml up -d

# 首次或更新 packages/shared 后先构建共享包
pnpm --filter @cunning-card/shared build

# 分别在两个终端启动前后端
pnpm dev:server
pnpm dev:web

# 停止数据库（保留数据卷）
docker compose -f infra/docker/docker-compose.dev.yml stop
```

### 2. 多项目并存模式（本机 `5432` / `5173` 已被占用时）

使用独立容器名 `cunningcard-postgres-alt`（映射 `5434`）与前端 `5174`，不修改仓库 `.env`：

```bash
# 若容器已创建，直接启动（保留数据卷）
docker start cunningcard-postgres-alt

# 首次创建容器（仅第一次需要）
docker run -d --name cunningcard-postgres-alt \
  -e POSTGRES_DB=cunningcard \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5434:5432 \
  -v docker_cunningcard-postgres-data:/var/lib/postgresql \
  postgres:18-alpine

# 启动后端（:2567）
cd apps/server && PORT=2567 APP_URL=http://localhost:5174 CORS_ORIGIN=http://localhost:5174 \
  DATABASE_URL=postgresql://postgres:postgres@localhost:5434/cunningcard \
  ./node_modules/.bin/tsx watch src/main.ts

# 启动前端（:5174）
cd apps/web && ./node_modules/.bin/vite --port 5174 --strictPort

# 日常停机（仅停止容器，数据卷完整保留）
docker stop cunningcard-postgres-alt
```

### 3. 本地构建与自检命令

```bash
# 改动 packages/shared 后必跑
pnpm --filter @cunning-card/shared build

# 服务端类型检查 + 自动化单元测试（20 项，已解耦数据库）
cd apps/server && ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsx --test test/*.test.ts

# 前端类型检查 + 生产构建验证
cd apps/web && ./node_modules/.bin/vue-tsc --noEmit && VITE_API_BASE_URL="" VITE_WS_BASE_URL="" ./node_modules/.bin/vite build
```

---

## 三、测试与预发环境（Test / Staging）

### 1. 自动化 CI 门禁

每次推送至 `dev` / `main` 或发起 PR 时，[ci.yml](../.github/workflows/ci.yml) 会自动执行：
`shared build → prisma:generate → server build & test → web build`。确保 CI 绿灯后再合入 `main`。

### 2. 隔离预发容器实测（发大版本 / 改数据库迁移或反代前）

在本地使用独立项目名 `cunningcard-staging` 与仓库外临时 env 文件（如 `/tmp/cunningcard-staging.env`），避免影响开发库和生产库：

```bash
cat > /tmp/cunningcard-staging.env <<'EOF'
POSTGRES_DB=cunningcard
POSTGRES_USER=postgres
POSTGRES_PASSWORD=staging_local_only_password
JWT_SECRET=staging_local_only_jwt_secret_at_least_32_chars
WEB_PORT=8080
APP_URL=http://localhost:8080
CORS_ORIGIN=http://localhost:8080
COOKIE_SECURE=false
EOF

# 构建并拉起预发栈
docker compose -p cunningcard-staging \
  -f infra/docker/docker-compose.prod.yml \
  --env-file /tmp/cunningcard-staging.env up -d --build

# 检查健康状态与数据库探针
docker compose -p cunningcard-staging -f infra/docker/docker-compose.prod.yml --env-file /tmp/cunningcard-staging.env ps
curl -sf http://127.0.0.1:8080/api/v1/health && echo ""
curl -sf http://127.0.0.1:8080/api/v1/ready && echo ""

# 浏览器验收 http://localhost:8080 完成后彻底清理预发容器与临时卷
docker compose -p cunningcard-staging \
  -f infra/docker/docker-compose.prod.yml \
  --env-file /tmp/cunningcard-staging.env down -v
rm -f /tmp/cunningcard-staging.env
```

> **低配云服务器提示（1 GiB 内存）**：不建议在生产服务器上同时常驻两套 Docker Compose 项目；预发验证放在本地开发机完成即可。

---

## 四、生产环境（Prod）发版、回滚与切换 HTTPS

以下命令默认在云服务器仓库根目录 `CunningCard/` 中执行（如当前用户未加入 `docker` 组，在 `docker` 前加 `sudo`）。

### 1. 标准发版流程（5 步闭环）

**第 1 步（本地电脑）**：在 `dev` 验证并推送 CI 绿灯后，快进合并到 `main`：

```bash
git checkout main && git merge --ff-only dev && git push origin main && git checkout dev
```

**第 2 步（云服务器）**：发版前先备份生产数据库：

```bash
mkdir -p ~/backups
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production exec -T postgres \
  pg_dump -U postgres cunningcard > ~/backups/cunningcard_$(date +%Y%m%d_%H%M%S).sql
```

**第 3 步（云服务器）**：拉取 `main` 最新代码并顺序构建（防低内存 OOM）：

```bash
git fetch origin && git checkout main && git pull origin main
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build server
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build web
```

**第 4 步（云服务器）**：重启服务（二选一）：

```bash
# 当前使用纯公网 IP / HTTP 模式：
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d

# 已绑定域名并使用 Caddy 自动 HTTPS 模式：
docker compose \
  -f infra/docker/docker-compose.prod.yml \
  -f infra/docker/docker-compose.https.yml \
  --env-file .env.production up -d
```

**第 5 步（验收）**：

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production ps
curl -sf http://127.0.0.1:8080/api/v1/ready && echo ""   # HTTPS 模式改测 https://<DOMAIN>/api/v1/ready
```

随后用浏览器开一局「AI 人机陪练」，确认 WebSocket 实时对局正常。

### 2. 代码回滚（新版本异常时秒级退回）

```bash
# 查看最近提交并切回上一个稳定 commit
git log -n 10 --oneline
git checkout <稳定commitSHA>

# 重新构建并拉起（PostgreSQL 数据卷不受影响）
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build server
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build web
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d
```
*(若使用 HTTPS 模式，`up -d` 需同时带上 `-f infra/docker/docker-compose.https.yml`；定位修复后记得回到 `git checkout main && git pull origin main`。)*

### 3. 数据库恢复（仅在误删/迁移异常时使用）

```bash
# 1. 先停掉应用服务避免写入冲突
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production stop server

# 2. 用备份文件恢复（按需替换备份文件名）
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production exec -T postgres \
  psql -U postgres -d cunningcard -v ON_ERROR_STOP=1 < ~/backups/cunningcard_YYYYMMDD_HHMMSS.sql

# 3. 恢复完成后重新启动后端
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production start server
```

### 4. 从「公网 IP HTTP」无痛升级到「域名 + Caddy 自动 HTTPS」

1. 在域名 DNS 后台将 `A` 记录指向服务器公网 IP，确保安全组放行 `80/tcp`、`443/tcp`（可选 `443/udp`）。
2. 编辑 `.env.production`（**保留原 `POSTGRES_PASSWORD` 与 `JWT_SECRET` 不动**）：
   ```env
   APP_URL=https://play.你的域名.com
   CORS_ORIGIN=https://play.你的域名.com
   COOKIE_SECURE=true
   DOMAIN=play.你的域名.com
   ACME_EMAIL=你的邮箱@example.com
   ```
3. 执行叠加启动（Caddy 自动申请证书并停止暴露 `8080`）：
   ```bash
   docker compose \
     -f infra/docker/docker-compose.prod.yml \
     -f infra/docker/docker-compose.https.yml \
     --env-file .env.production up -d
   ```

---

## 五、日常巡检、排障与磁盘清理

### 1. 查看日志与服务状态

```bash
# 容器状态与健康度
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production ps

# 实时跟踪日志（可指定 server / web / postgres / caddy）
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production logs -f --tail=100 server
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production logs -f --tail=100 web
```

### 2. 常见故障速查

| 现象 | 常见原因 | 排查方向 |
| :--- | :--- | :--- |
| 外部完全打不开页面 | 云防火墙未放行端口 | 检查安全组 `8080`（或 `80`/`443`），确认 `ps` 显示 `web`/`caddy` 为 `healthy` |
| 页面打开但登录报 403 / Cookie 不保存 | `CORS_ORIGIN` / `APP_URL` 与访问地址不一致，或 HTTP 下误开 `COOKIE_SECURE=true` | 核对 `.env.production` 中协议、IP/域名、端口与末尾无斜杠，改完执行 `up -d` 重建 `server` |
| 进房间失败 / WebSocket 断连 | 反代未透传 `Upgrade` / `Connection` 或超时过短 | 检查 `infra/docker/nginx.conf` 及上层反代（3600s 超时） |
| 构建镜像卡死或被 `Killed` | 1 GiB 内存机器并发构建 OOM | 确认已开启 2 GB Swap（`free -h`），并按 `build server` → `build web` 顺序构建 |
| `server` 启动重启循环 | `JWT_SECRET` 为默认值或数据库连接异常 | 查看 `logs --tail=100 server`，确认 `prisma migrate deploy` 与 `DATABASE_URL` |

### 3. 小硬盘服务器安全清理构建缓存（防磁盘占满）

多次发版后旧镜像与 BuildKit 缓存会占用数 GB 空间，建议定期查看并清理：

```bash
# 查看磁盘与 Docker 占用
df -h
docker system df

# 安全清理悬空旧镜像与构建缓存（不会删除运行中容器和数据库）
docker image prune -f
docker builder prune -f
```

> **⚠️ 严禁误操作**：在生产服务器上执行 `docker system prune` 或 `docker compose down` 时，**绝对不要**随意添加 **`--volumes`** 或 **`-v`** 参数，否则会连同 `cunningcard_pg_data` 数据库卷一起永久删除。
