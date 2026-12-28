# Docker 部署文件说明

本目录包含 CunningCard 的本地开发与生产容器编排配置，完整上线步骤请查阅 [deploy-prod.md](../../docs/deploy-prod.md)。

| 文件 | 用途 |
| :--- | :--- |
| `docker-compose.dev.yml` | 本地开发用 PostgreSQL 容器（映射 `5432`） |
| `docker-compose.prod.yml` | 生产一体化编排（`postgres:18-alpine` + `server` + `web` Nginx） |
| `docker-compose.https.yml` | Caddy 自动 HTTPS 叠加编排（收敛 `web` 端口，暴露 `80`/`443`） |
| `Dockerfile.server` | Node 24 Alpine 后端多阶段构建（含 Prisma CLI 与 `/api/v1/ready` 探针） |
| `Dockerfile.web` | 前端静态资源多阶段构建 + Nginx `1.27-alpine` 托管 |
| `nginx.conf` | 容器内 Nginx 配置（SPA 回退、Gzip、`/api/`、`/matchmake/` 与 WebSocket 反代） |
| `Caddyfile` | Caddy 反向代理与 Let's Encrypt 自动 TLS 配置 |
