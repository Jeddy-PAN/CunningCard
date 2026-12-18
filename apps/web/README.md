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

1. 对局页当前采用黑金 VIP 休闲厅背景（`lounge_bg_gold.png`）+ 响应式椭圆 CSS 扑克牌桌布局，已对齐 `docs/game-page-layout-v1.0.md`
2. 桌位信息与筹码由 `GameSeatBadge.vue` 与 3D 矢量 SVG 组件 `PokerChipStack.vue` 呈现，牌桌左侧独立陈列堆叠牌库与可点击公开弃牌堆
3. 加注采用横向筹码滑动条浮层（最低 1 筹码、`-`/`+` 微调、`1/2 底池`、`All-in` 与双方有效筹码上限）
4. 卡牌牌面当前采用卡框 PNG + 点数/花色 SVG 动态拼装
5. 内置 Web Audio 合成牌桌音效与大厅/对局双场景 BGM（支持在 `src/assets/audio/` 放入 `.mp3/.ogg/.wav` 自动覆盖），首页/房间页/对局设置均提供实时音量与静音控制（持久化至 `localStorage`）
6. 对局交互增强包含发牌错峰入场与 3D 翻牌动效、筹码/底池脉冲反馈、弃牌堆上/下等牌记牌统计与筛选、质疑风险确认浮层、可点击跳过的回合结果弹窗，以及 `src/services/realtime.ts` 在生产同源配置（`VITE_WS_BASE_URL=""`）下的 `ws://`/`wss://` 自动推导
7. `pixi.js` 依赖已接入，但尚未承担正式牌桌动画与逐帧表现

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

1. [项目总览](../../README.md)
2. [前端结构](../../docs/frontend-structure-v1.0.md)
3. [前端工程规范](../../docs/frontend-engineering-v1.0.md)
4. [GamePage 布局蓝图](../../docs/game-page-layout-v1.0.md)
5. [美术资源规范](../../docs/art-assets-spec-v1.0.md)
