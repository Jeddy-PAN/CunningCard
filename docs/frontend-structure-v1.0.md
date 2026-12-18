# CunningCard V1.0 前端结构定义

## 目标

本文档用于定义 CunningCard V1.0 的前端页面结构、页面区块、组件分层和状态边界。

本文档属于前端结构设计文档，主要回答：

1. V1.0 前端有哪些主页面
2. 哪些内容采用弹窗式页面
3. 每个页面包含哪些核心区块
4. 页面与组件应如何分层
5. 哪些状态属于全局，哪些状态属于局部

本文档不包含高保真视觉设计稿。

---

## 一、页面结构结论

V1.0 前端页面结构采用“少页面 + 大弹窗 + 对局浮层”的方式。

### 主页面

V1.0 主页面建议只保留：

1. `LandingPage`
2. `RoomPage`
3. `GamePage`

### 弹窗式页面

以下内容不使用独立路由页，而使用首页上的大弹窗页：

1. `RegisterModal`
2. `LoginModal`
3. `RulesModal`

### 浮层

以下内容在对局页中以浮层形式出现：

1. `SettlementOverlay`

---

## 二、整体设计原则

1. 首页承载主要入口和弹窗承载内容。
2. 注册、登录和规则查看都不跳转到新的独立页面。
3. 首页在弹窗打开时需要进行暗化处理。
4. 对局页优先保证连续性，不因结算切换到独立结算页。
5. 页面数量尽量少，降低 H5 使用成本。

---

## 三、页面与弹窗关系

### 1. LandingPage

首页是 V1.0 的主入口页面。

它负责：

1. 展示游戏名称和入口氛围
2. 提供账号入口与规则入口
3. 提供随机匹配、创建房间、加入房间入口
4. 提供显式游客进入入口
5. 打开注册弹窗
6. 打开登录弹窗
7. 打开规则弹窗

### 2. RegisterModal

注册弹窗在首页上层打开。

特点：

1. 采用大弹窗布局
2. 页面背景保持可见但暗化
3. 承载完整注册表单

### 3. LoginModal

登录弹窗在首页上层打开。

特点：

1. 采用大弹窗布局
2. 页面背景保持可见但暗化
3. 承载完整登录表单

### 4. RulesModal

规则页采用弹窗式页面，不采用独立页面。

特点：

1. 与注册、登录保持一致的弹窗层级风格
2. 支持纵向滚动
3. 适合下拉阅读详细规则内容

### 5. RoomPage

房间页是从首页进入对局前的过渡页面。

它负责：

1. 展示房间号
2. 展示双方玩家状态
3. 处理准备与取消准备
4. 处理等待和开局提示

### 6. GamePage

对局页是 V1.0 的核心页面。

它负责：

1. 展示对局核心信息
2. 展示操作区
3. 展示日志区
4. 展示弃牌堆入口
5. 在页面内显示结算浮层

### 7. SettlementOverlay

结算采用对局页内部浮层，而不是独立结算页。

特点：

1. 用于显示回合结算或整局结算
2. 保持玩家仍处于对局上下文中
3. 支持“再来一局”和“返回首页”等操作

---

## 四、页面区块定义

### LandingPage 区块

首页建议包含以下区块：

1. `LandingTopBar`
   游戏标题、账号入口、规则入口

2. `PrimaryActions`
   随机匹配、AI 人机陪练、创建房间、加入房间

3. `GuestEntry`
   未进入身份时的游客进入入口

4. `JoinRoomModal`
   房间号输入与加入操作

5. `AuthAndRulesModals`
   注册、登录、改密、规则查看

### RoomPage 区块

房间页建议包含以下区块：

1. `RoomHeader`
   房间号、房间状态、离开房间

2. `RoomPlayersPanel`
   两个玩家位置及其准备状态（空位支持添加 AI 陪练、AI 在场支持移除 AI 及非正式战绩提示）

3. `RoomActions`
   准备、取消准备、离开房间

4. `RoomStatusPanel`
   等待提示、错误提示、开始倒计时浮层

### GamePage 区块

对局页当前包含以下区块：

1. `GameTopBar`
   房间号与回合徽标、设置入口、对局入口

2. `StatusToast` & `ActionToast`
   顶部断线/重连状态轻提示，以及牌桌右侧对手动作短提示

3. `DeckAndDiscardDock`
   牌桌左侧实体牌库堆叠与可点击公开弃牌堆预览位

4. `OpponentZone`（含 `GameSeatBadge`）
   对手暗手牌扇形缩略、头像昵称、先手标识、剩余筹码、质疑宝石、已选牌预览与宣称标签

5. `GameTableCenter`（含 `PokerChipStack`）
   双方下注筹码行、3D 矢量筹码底池、阶段提示与倒计时胶囊

6. `SelfZone`（含 `GameHandRow` & `GameSeatBadge`）
   自己已选牌、宣称、居中交互手牌与自己席位铭牌

7. `GameActionPanel`
   宣称、选牌、重构选牌、5 键下注控制栏与可展开横向加注滑动条浮层

8. `GameUtilityModals` & `GameRoundResultModal` & `GameSettlementModal`
   设置/规则/对局记录/弃牌堆/退赛确认弹窗、回合结算简报浮层与整局结算弹层

---

## 五、规则页结构要求

规则页采用 `RulesModal` 实现，并具有以下要求：

1. 内容为详细版规则说明
2. 支持纵向滚动阅读
3. 应包含章节结构
4. 应包含术语说明
5. 应包含示例流程
6. 应包含常见问题

---

## 六、对局辅助信息要求

V1.0 中，对局记录和弃牌堆优先以弹窗方式承载。

要求如下：

1. 默认不常驻占据主界面核心空间
2. 必须能从顶部 `对局` 入口快速打开
3. 弹窗内容允许独立滚动
4. 不得破坏 `GamePage` 单屏无滚动目标

---

## 七、组件分层建议

前端组件建议分为三层：

### 1. 页面级组件

例如：

1. `LandingPage`
2. `RoomPage`
3. `GamePage`

### 2. 业务区块组件（`features/game/components/` 等）

当前对局与账号核心业务组件：

1. `GameTopBar`
2. `GameSeatBadge`（桌位铭牌，整合头像、昵称、先手、筹码、质疑次数宝石与倒计时）
3. `GameDeckDock`（牌桌左侧物理牌库堆叠与可点击公开弃牌堆预览位）
4. `GameTableCenter`（中央底池与双方下注区）
5. `GameHandRow`（手牌展示与选牌/重构交互）
6. `GameActionPanel`（阶段主控栏与横向加注滑动条浮层）
7. `GameRoundResultModal`（回合结算与质疑亮牌展示）
8. `GameUtilityModals`（设置含内嵌声音面板、规则、对局记录、公开弃牌堆、退赛确认）
9. `GameSettlementModal`（整局结束、筹码对比与再来一局入口）
10. `AccountInfoModal`（首页正式账号资料、对局统计与退出登录弹窗）
11. `AudioSettingsPanel` / `AudioSettingsModal`（三端通用的声音开关、BGM/SFX 音量滑块与试听组件）

> 注：早期过渡组件 `GameActionButton.vue`、`PlayerSeatPanel.vue` 与 `GamePlayerCard.vue` 已在工程清理与 UI 重构阶段移除，统一由 `AppButton.vue` 与 `GameSeatBadge.vue` 替代。

### 3. 基础与领域通用组件（`components/`）

1. `AppButton`
2. `AppInput`
3. `AppModal`
4. `GameCard`
5. `PokerChipStack`（3D 矢量 SVG 筹码堆）

---

## 八、对局页内部边界

`GamePage` 建议进一步拆分为以下结构域：

1. `game/ui`
   普通信息面板和状态展示

2. `game/table`
   牌桌中心区与后续 PixiJS 容器

3. `game/actions`
   操作区

4. `game/utility`
   设置、规则、对局记录、弃牌堆等辅助入口与弹窗

5. `game/overlays`
   结算浮层与中断提示层

---

## 九、状态边界建议

### 建议进入全局状态的内容

1. 当前身份状态
2. 当前房间信息
3. 房间玩家状态
4. 当前对局阶段
5. 当前行动者
6. 倒计时
7. 重连状态
8. 再来一局状态

### 可放在局部组件状态中的内容

1. 表单输入值
2. 弹窗开关
3. 房间号输入框内容
4. 规则页当前阅读位置
5. 弃牌详情面板开关

---

## 十、结构结论

V1.0 前端结构以 `LandingPage + RoomPage + GamePage` 三个主页面为核心，通过首页弹窗承载注册、登录和规则页，通过对局浮层承载结算结果，以减少切页成本并强化 H5 首发体验。
