# CunningCard 生产环境部署指南

本文档说明如何使用 `infra/docker/docker-compose.prod.yml` 一键部署 PostgreSQL + Node/Colyseus 后端 + Nginx SPA 前端（含 HTTP 与 WebSocket 同源反代）。日常 Dev / Staging / Prod 环境切换、发版回滚、数据库恢复与磁盘清理命令见 [ops-runbook.md](./ops-runbook.md)。

---

## 1. 部署前准备

1. 服务器已安装 Docker 与 Docker Compose v2。
2. 在仓库根目录创建 `.env.production`：

   ```bash
   cp .env.production.example .env.production
   ```

3. 编辑 `.env.production`，务必修改以下关键配置：
   - `POSTGRES_PASSWORD`：PostgreSQL 强密码
   - `JWT_SECRET`：至少 32 位随机密钥（生产模式开启强校验，保留 `replace_me` 会拒绝启动）
   - `APP_URL` 与 `CORS_ORIGIN`：实际公网访问地址（例如 `https://play.example.com`）
   - `COOKIE_SECURE`：使用 HTTPS 时设为 `true`；仅局域网 HTTP 试玩时设为 `false`

---

## 2. 一键构建与启动

在仓库根目录执行：

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d --build
```

启动顺序说明：
1. `postgres`（`postgres:18-alpine`）率先启动并通过 `pg_isready` 健康检查；
2. `server` 自动执行 `prisma migrate deploy` 后监听 `:2567`，并通过 `/api/v1/ready` 就绪探针；
3. `web`（Nginx `1.27-alpine`）在端口 `${WEB_PORT:-8080}` 对外提供服务，同源转发 `/api/`、`/matchmake/` 与 Colyseus WebSocket。

### 纯公网 IP 免域名试玩（无 HTTPS）

1. 云安全组 / 防火墙放行 `WEB_PORT`（如 `8080/tcp` 或改为 `80/tcp`）。
2. 在 `.env.production` 中设置 `APP_URL=http://<服务器公网IP>:8080`、`CORS_ORIGIN=http://<服务器公网IP>:8080` 与 `COOKIE_SECURE=false`（若使用 `80` 端口则省略 `:8080`）。
3. 仅启动基础编排 `docker-compose.prod.yml`（不叠加 `docker-compose.https.yml`）。

### 低内存服务器（1G / 2G）防 OOM 构建建议

1. 首次部署建议提前创建 2 GB Swap：
   ```bash
   sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```
2. 按服务顺序逐个构建，降低并发峰值内存：
   ```bash
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build server
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build web
   docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d
   ```

---

## 3. HTTPS 反向代理部署模板

### 方案 A（推荐）：Docker Compose + Caddy 自动 HTTPS

项目已内置 [Caddyfile](../infra/docker/Caddyfile) 与 [docker-compose.https.yml](../infra/docker/docker-compose.https.yml) 叠加编排，自动申请并续期 Let's Encrypt 证书、开启 HTTP/3 与 WebSocket 同源透传，并收敛 `web` 端口仅由 Caddy 对外暴露 `80` / `443`：

1. 在 `.env.production` 中配置 `DOMAIN`（需已解析到服务器公网 IP）、`ACME_EMAIL`、`APP_URL=https://<你的域名>`、`CORS_ORIGIN=https://<你的域名>` 与 `COOKIE_SECURE=true`（使用 Caddy 叠加编排时 `TRUST_PROXY` 默认自动设为 `2`，无需手动修改）。
2. 在仓库根目录一键启动：
   ```bash
   docker compose \
     -f infra/docker/docker-compose.prod.yml \
     -f infra/docker/docker-compose.https.yml \
     --env-file .env.production up -d --build
   ```

### 方案 B：宿主机 Nginx + Certbot

若服务器宿主机已部署 Nginx，可先使用 `docker-compose.prod.yml` 在 `127.0.0.1:${WEB_PORT:-8080}` 启动应用（注意此时如经过 2 层反代可将 `.env.production` 中的 `TRUST_PROXY` 设为 `2`），再参考模板 [cunningcard.https.conf.example](../infra/nginx/cunningcard.https.conf.example) 配置 443 端口、TLS 证书及 `Upgrade` / `Connection` / `3600s` WebSocket 超时头部。

---

## 4. 运维检查与备份

- **验证服务状态与探针**：
  ```bash
  docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production ps
  curl -sf http://127.0.0.1:${WEB_PORT:-8080}/api/v1/health
  curl -sf http://127.0.0.1:${WEB_PORT:-8080}/api/v1/ready
  ```
- **导出数据库备份**：
  ```bash
  docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production exec -T postgres \
    pg_dump -U postgres cunningcard > backup_$(date +%Y%m%d_%H%M%S).sql
  ```
- **后续版本更新**（保留 PostgreSQL 数据卷）：
  ```bash
  git pull origin main
  docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production build server web
  docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d
  ```
  *(若启用了 Caddy HTTPS 叠加编排，最后一条 `up -d` 命令需同时带上 `-f infra/docker/docker-compose.https.yml`。)*

---

## 5. 对外发布前检查清单

- **域名解析与防火墙**：确认 `DOMAIN` 的 DNS `A`/`AAAA` 记录已指向服务器，安全组/防火墙已放行 `80/tcp`、`443/tcp`（及可选 `443/udp`）。
- **密钥与环境变量**：确认 `.env.production` 中的 `POSTGRES_PASSWORD` 与 `JWT_SECRET` 已替换为高强度随机值（禁止使用示例占位值）。
- **同源与安全 Cookie**：确认 `APP_URL`、`CORS_ORIGIN` 与访问域名完全一致（含 `https://`），且 `COOKIE_SECURE=true`。
- **线上探针与 WebSocket 验证**：部署完成后访问 `https://<你的域名>/api/v1/ready` 确认返回 `ready`，并通过浏览器开局 `AI 人机陪练` 验证 `wss://<你的域名>/` 实时对局正常。
