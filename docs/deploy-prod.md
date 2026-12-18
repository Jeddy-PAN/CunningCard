# CunningCard 生产环境部署指南

本文档说明如何使用 `infra/docker/docker-compose.prod.yml` 一键部署 PostgreSQL + Node/Colyseus 后端 + Nginx SPA 前端（含 HTTP 与 WebSocket 同源反代）。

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

---

## 3. HTTPS 反向代理建议（Caddy / 上层 Nginx）

推荐在宿主机使用 Caddy 或上层 Nginx 终结 TLS（443 端口），转发到 `127.0.0.1:${WEB_PORT:-8080}`：

- **Caddy 示例**：
  ```caddyfile
  play.example.com {
    reverse_proxy 127.0.0.1:8080
  }
  ```

- **Nginx 示例**：注意开启 `proxy_http_version 1.1`、`Upgrade $http_upgrade`、`Connection "upgrade"` 与较长 `proxy_read_timeout`（如 `3600s`），避免 Colyseus 长连接闲置断开。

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
