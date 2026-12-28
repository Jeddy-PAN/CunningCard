# CunningCard 文档索引

本目录用于存放 CunningCard 项目的产品、规则、协议、前后端结构、工程规范和美术资源规范文档。

## 文档目录

1. [product-definition-v1.0.md](./product-definition-v1.0.md)
   产品定义与 V1.0 范围。
2. [account-system-v1.0.md](./account-system-v1.0.md)
   账号、游客、登录、升级、密码相关规则。
3. [game-flow-v1.0.md](./game-flow-v1.0.md)
   游戏流程、回合流程与规则细节。
4. [data-records-v1.0.md](./data-records-v1.0.md)
   对局记录与统计口径。
5. [data-model-v1.0.md](./data-model-v1.0.md)
   数据模型与持久化结构。
6. [protocol-realtime-v1.0.md](./protocol-realtime-v1.0.md)
   实时通信协议。
7. [api-http-v1.0.md](./api-http-v1.0.md)
   HTTP 接口定义。
8. [frontend-structure-v1.0.md](./frontend-structure-v1.0.md)
   前端页面、组件和结构规划。
9. [ui-system-v1.0.md](./ui-system-v1.0.md)
   UI 系统、设计令牌与可复用组件定义。
10. [shared-structure-v1.0.md](./shared-structure-v1.0.md)
   `packages/shared` 结构与共享类型定义。
11. [frontend-engineering-v1.0.md](./frontend-engineering-v1.0.md)
   Vue、Pixi、性能、适配与工程约束。
12. [game-page-layout-v1.0.md](./game-page-layout-v1.0.md)
   `GamePage` 单屏牌桌布局规范与实际对齐说明。
13. [art-assets-spec-v1.0.md](./art-assets-spec-v1.0.md)
   美术资源命名规范、尺寸规范、目录模板与分批准备清单。
14. [fix-plan/README.md](./fix-plan/README.md)
   问题修复、规则对齐、安全加固、UI 重构与阶段交付记录。
15. [deploy-prod.md](./deploy-prod.md)
   生产环境 Docker Compose + Nginx + WebSocket 反向代理部署指南。
16. [ops-runbook.md](./ops-runbook.md)
   Dev / Staging / Prod 环境隔离、发版回滚、数据库备份恢复与日常排障命令手册。

## 建议阅读顺序

1. 产品定义
2. 游戏流程
3. 数据模型
4. 实时协议
5. 前端结构
6. UI 系统
7. 对局页布局蓝图
8. 前端工程规范
9. 美术资源规范
10. 分阶段修复与重构记录（`fix-plan`）
11. 生产环境部署指南（`deploy-prod.md`）
12. 运维与环境切换手册（`ops-runbook.md`）
