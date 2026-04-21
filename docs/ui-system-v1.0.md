# CunningCard V1.0 UI 系统定义

## 目标

本文档用于定义 CunningCard V1.0 的 UI 统一规则、颜色体系、设计变量和可复用组件边界。

本文档的目的不是给出高保真视觉稿，而是为前端开发提供统一的 UI 约束，避免在各个 Vue 文件中重复发明样式体系。

---

## 一、UI 系统原则

V1.0 UI 系统遵循以下原则：

1. 所有公共交互控件优先抽为可复用组件。
2. 所有长期使用的颜色、圆角、阴影、间距都优先进入全局变量。
3. 页面负责组合，不负责重新发明基础控件样式。
4. 对局相关组件可以有领域特征，但不能脱离统一 token 体系。
5. 禁止在页面组件中长期写死大量颜色值和尺寸魔法值。

---

## 二、视觉方向

V1.0 的整体视觉方向采用经典棋牌桌风格：

1. 主基调为深桌绿
2. 强调色为黄铜金
3. 文本与信息高亮以象牙白为主
4. 背景与阴影以深炭黑和深绿黑为主
5. 风险、弃牌、质疑失败等高风险反馈采用偏深红色

这套方向适合：

1. 棋牌类产品
2. H5 竖屏场景
3. 首页暗化背景与大弹窗结构
4. 对局页中需要突出牌桌中心区域的界面

---

## 三、V1.0 颜色体系

### 主色

1. `--cc-color-bg-root: #071310`
   全局最深背景

2. `--cc-color-bg-surface: #10211d`
   页面主表面背景

3. `--cc-color-bg-panel: #173129`
   卡片、信息面板背景

4. `--cc-color-bg-panel-soft: #203d34`
   次级面板背景

### 品牌与强调色

1. `--cc-color-brand: #d3b25b`
   主品牌强调色，适用于主按钮、重要徽标、关键强调

2. `--cc-color-brand-strong: #f0cf73`
   悬停、激活、重点高亮

3. `--cc-color-brand-muted: #8f7740`
   次级金色信息

### 文本色

1. `--cc-color-text-primary: #f2efe8`
   主要文本

2. `--cc-color-text-secondary: #c8c2b5`
   次要文本

3. `--cc-color-text-muted: #8d958f`
   低优先级文本

4. `--cc-color-text-dark: #0f1714`
   用于浅底或高亮按钮上的深色文本

### 状态色

1. `--cc-color-success: #3fbf7f`
   成功、准备完成、连接恢复

2. `--cc-color-warning: #d89a3d`
   倒计时、注意提示

3. `--cc-color-danger: #b84b4b`
   弃牌、失败、非法风险提示

4. `--cc-color-info: #4da2c7`
   普通信息提示

### 特殊游戏色

1. `--cc-color-challenge: #c95b47`
   质疑动作和高风险操作

2. `--cc-color-pot: #f0cf73`
   奖池金额高亮

3. `--cc-color-locked: #6f776f`
   已锁定、不可变更提示

4. `--cc-color-disconnect: #d07a45`
   掉线等待状态提示

### 边框与分隔

1. `--cc-color-border-soft: rgba(242, 239, 232, 0.10)`
2. `--cc-color-border-default: rgba(242, 239, 232, 0.16)`
3. `--cc-color-border-strong: rgba(211, 178, 91, 0.35)`

### 遮罩与浮层

1. `--cc-color-overlay: rgba(4, 9, 8, 0.72)`
2. `--cc-color-overlay-strong: rgba(4, 9, 8, 0.86)`

---

## 四、设计变量

### 圆角

1. `--cc-radius-xs: 8px`
2. `--cc-radius-sm: 12px`
3. `--cc-radius-md: 16px`
4. `--cc-radius-lg: 24px`
5. `--cc-radius-pill: 999px`

### 间距

1. `--cc-space-1: 4px`
2. `--cc-space-2: 8px`
3. `--cc-space-3: 12px`
4. `--cc-space-4: 16px`
5. `--cc-space-5: 20px`
6. `--cc-space-6: 24px`
7. `--cc-space-8: 32px`
8. `--cc-space-10: 40px`

### 阴影

1. `--cc-shadow-sm: 0 6px 18px rgba(0, 0, 0, 0.18)`
2. `--cc-shadow-md: 0 14px 36px rgba(0, 0, 0, 0.24)`
3. `--cc-shadow-lg: 0 24px 60px rgba(0, 0, 0, 0.32)`

### 字号层级

1. `--cc-font-size-xs: 12px`
2. `--cc-font-size-sm: 14px`
3. `--cc-font-size-md: 16px`
4. `--cc-font-size-lg: 20px`
5. `--cc-font-size-xl: 28px`
6. `--cc-font-size-hero: 40px`

### 动效

1. `--cc-motion-fast: 120ms`
2. `--cc-motion-base: 200ms`
3. `--cc-motion-slow: 320ms`

### 层级

1. `--cc-z-base: 1`
2. `--cc-z-sticky: 20`
3. `--cc-z-dropdown: 40`
4. `--cc-z-modal: 80`
5. `--cc-z-overlay: 100`
6. `--cc-z-toast: 120`

---

## 五、必须统一的基础组件

以下组件必须进入可复用基础组件体系，不允许页面内各自重写一份。

### 基础交互组件

1. `AppButton`
2. `AppInput`
3. `AppPasswordInput`
4. `AppIconButton`
5. `AppActionChip`

### 基础容器组件

1. `AppModal`
2. `AppPanel`
3. `AppCard`
4. `AppSection`

### 基础信息组件

1. `AppBadge`
2. `AppStatusBadge`
3. `AppCountdown`
4. `AppToast`
5. `AppEmptyState`

### 基础导航与辅助组件

1. `AppTabs`
2. `AppSectionTitle`
3. `AppDivider`

---

## 六、必须统一的游戏领域组件

以下组件属于游戏领域复用组件，应优先抽取，不允许散落在页面中各写一份。

1. `PlayerInfoCard`
2. `RoomSeatCard`
3. `ChipDisplay`
4. `ChallengeBadge`
5. `HandCard`
6. `CardSlot`
7. `BetActionBar`
8. `GameLogList`
9. `ResolutionBanner`
10. `DiscardStackTrigger`
11. `ReconnectBanner`
12. `PotDisplay`

---

## 七、页面样式约束

### 页面组件不允许做的事

1. 不允许重新定义新的主按钮样式体系
2. 不允许重新定义新的输入框样式体系
3. 不允许重新定义新的弹窗视觉体系
4. 不允许长期直接写死十几个颜色值作为页面主题
5. 不允许把已有复用组件复制一份后局部改样式继续使用

### 页面组件允许做的事

1. 基于统一组件做布局组合
2. 调整区块顺序和响应式排列
3. 在统一 token 约束内做适度尺寸和密度调整

---

## 八、样式组织建议

建议前端样式按以下层级组织：

1. `styles/tokens.css`
   定义颜色、间距、圆角、阴影、层级等变量

2. `styles/base.css`
   定义 reset、排版、通用元素基础样式

3. `components/base/*`
   基础复用组件样式

4. `components/game/*`
   游戏领域复用组件样式

5. `pages/*`
   页面仅保留布局级样式，不承载通用视觉规则

说明：

1. 当前仓库首版仍可先将核心 token 落在 `styles/global.css`
2. 随着页面和组件继续增多，再拆分为 `tokens.css` 与 `base.css`

---

## 九、首页与弹窗颜色策略

考虑到 V1.0 首页采用暗化背景和大弹窗结构，建议：

1. 首页背景使用深桌绿到深炭黑的渐变背景
2. 弹窗使用更亮一级的深绿面板色
3. 主按钮采用品牌金色
4. 次按钮采用深面板边框样式
5. 风险操作和质疑相关操作使用深红橙色系

---

## 十、对局页颜色策略

对局页建议遵循以下规则：

1. 牌桌核心区背景比页面背景更深或更聚焦
2. 奖池金额使用金色高亮
3. 当前行动者使用品牌金或高亮描边
4. 质疑按钮单独使用挑战色
5. 弃牌、失败、掉线超时相关反馈使用风险色
6. 倒计时在接近结束时从普通色切换为警告色

---

## 十一、开发结论

V1.0 前端开发必须基于统一 token 和可复用组件体系推进，不允许在每个 Vue 文件中独立复制样式体系。

配色体系首版统一采用：

1. 深桌绿背景
2. 黄铜金强调
3. 象牙白文本
4. 深红风险提示

后续若要调整视觉风格，应优先改 token，不应逐页重写样式。
