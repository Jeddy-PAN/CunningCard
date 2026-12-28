# Nginx 反向代理模板说明

- `cunningcard.https.conf.example`：供**宿主机 Nginx + Certbot** 部署 HTTPS 时使用的参考模板（包含 HTTP→HTTPS 跳转、TLS 1.2/1.3、安全响应头与 `3600s` WebSocket 长连接透传，转发至 `127.0.0.1:8080`）。
- 容器内部用于同源分发 SPA 与代理后端的 Nginx 配置位于 [../docker/nginx.conf](../docker/nginx.conf)。

完整部署方案对比与上线前检查清单见 [deploy-prod.md](../../docs/deploy-prod.md)。
