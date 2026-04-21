# `@cunning-card/web`

`@cunning-card/web` 是 CunningCard 的 H5 前端应用，当前基于 Vue 3、Vite、TypeScript、Pinia 和 Vue Router。

## 当前范围

当前前端已经包含：

1. `LandingPage`
   首页入口、账号相关弹窗、规则弹窗、游客进入、匹配/建房/加房入口
2. `RoomPage`
   房间等待、准备/取消准备、开局倒计时
3. `GamePage`
   单屏对局页、顶部工具栏、对手区、中央牌桌区、自己区、底部操作区、对局辅助弹窗、整局结算弹层

## 当前实现说明

1. 对局页当前以 Vue DOM + CSS 布局为主，已对齐 `docs/game-page-layout-v1.0.md`
2. `pixi.js` 依赖已接入，但尚未承担正式牌桌动画与逐帧表现
3. 当前固定加注按钮为 `1 / 5 / 10 / 50`
4. `all-in` 与自定义加注交互保留到后续版本
5. 卡牌牌面当前采用卡框 PNG + 点数/花色 SVG 动态拼装

## 目录重点

```text
apps/web/
  src/
    assets/        静态资源
    components/    基础与领域复用组件
    features/      按业务划分的功能模块
    game/          预留给后续牌桌核心表现层
    pages/         Landing / Room / Game 页面
    router/        路由
    services/      HTTP / realtime 通信
    stores/        Pinia 状态
    styles/        全局样式与 token
```

## 常用命令

在仓库根目录执行：

```bash
pnpm --filter @cunning-card/web dev
pnpm --filter @cunning-card/web build
pnpm --filter @cunning-card/web exec vue-tsc -b
```

## 相关文档

1. [项目总览](C:/Apps/CunningCard/README.md)
2. [前端结构](C:/Apps/CunningCard/docs/frontend-structure-v1.0.md)
3. [前端工程规范](C:/Apps/CunningCard/docs/frontend-engineering-v1.0.md)
4. [GamePage 布局蓝图](C:/Apps/CunningCard/docs/game-page-layout-v1.0.md)
5. [美术资源规范](C:/Apps/CunningCard/docs/art-assets-spec-v1.0.md)
