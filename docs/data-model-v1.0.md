# CunningCard V1.0 数据模型定义

## 目标

本文档用于统一 CunningCard V1.0 的逻辑数据结构定义，作为产品文档与数据库实现之间的中间层。

本文档的作用是：

1. 定义 V1.0 中有哪些核心数据实体
2. 定义每个实体的核心字段和含义
3. 定义哪些数据需要持久化，哪些只在运行期存在
4. 作为后续 `Prisma schema` 的上位参考

---

## 一、文档层级关系

V1.0 的数据定义遵循以下关系：

1. 产品定义文档
2. 数据模型文档
3. 数据库实现文件

即：

`产品文档 -> 数据模型文档 -> Prisma schema`

数据库文件不能脱离数据模型文档单独演化。

---

## 二、数据分层

V1.0 的数据分为三层：

1. 持久化账号数据
2. 持久化对局结果数据
3. 运行期房间与对局状态数据

### 持久化账号数据

用于保存正式账号及其基础统计信息。

### 持久化对局结果数据

用于保存每一局对战的整局结果摘要。

### 运行期房间与对局状态数据

用于支撑实时联机过程，不作为长期历史数据保存。

---

## 三、核心实体

V1.0 建议以以下实体为主：

1. `User`
2. `UserGameStats`
3. `MatchRecord`
4. `RoomRuntimeState`
5. `GameRuntimeState`

其中：

1. `User`、`UserGameStats`、`MatchRecord` 属于持久化实体
2. `RoomRuntimeState`、`GameRuntimeState` 属于运行期实体，不作为长期数据库历史存储
3. V1.0 不为游客身份单独建立持久化数据库实体

---

## 四、实体定义

### 1. User

用于表示正式账号用户。

建议字段：

1. `id`
   系统内部唯一主键
2. `accountName`
   唯一账号名
3. `passwordHash`
   密码摘要
4. `nickname`
   唯一玩家昵称
5. `securityQuestionId`
   安全问题标识
6. `securityAnswerHash`
   安全问题答案摘要
7. `status`
   账号状态
8. `createdAt`
   注册时间
9. `updatedAt`
   更新时间
10. `lastLoginAt`
   最近一次登录时间

### User 说明

1. `accountName` 与 `nickname` 是两个独立字段
2. `accountName` 用于登录
3. `nickname` 用于游戏内展示
4. `User` 需要保存安全问题标识和安全答案摘要，以支持 V1.0 的忘记密码流程

---

### 2. UserGameStats

用于表示正式账号的基础游玩统计。

建议字段：

1. `id`
   系统内部唯一主键
1. `userId`
   关联 `User`
2. `totalMatches`
   总对局数
3. `wins`
   胜局数
4. `losses`
   败局数
5. `lastCompletedMatchAt`
   最近一次完成对局时间
6. `createdAt`
   创建时间
7. `updatedAt`
   更新时间

### UserGameStats 说明

1. V1.0 的“当前游玩记录”即为该实体
2. 不包含完整战绩历史列表
3. 不包含回放、资产、成长等复杂数据

---

### 3. MatchRecord

用于表示一整局对战的结果摘要。

建议字段：

1. `id`
   对局唯一标识
2. `startedAt`
   开始时间
3. `endedAt`
   结束时间
4. `endReason`
   结束原因
5. `playerAType`
   玩家 A 身份类型
6. `playerAUserId`
   玩家 A 正式账号 ID，若为游客则为空
7. `playerAGuestTag`
   玩家 A 游客标识摘要，若为正式账号则为空
8. `playerANickname`
   玩家 A 昵称
9. `playerAResult`
   玩家 A 胜负结果
10. `playerAFinalChips`
    玩家 A 本局结束时筹码结果
11. `playerBType`
   玩家 B 身份类型
12. `playerBUserId`
    玩家 B 正式账号 ID，若为游客则为空
13. `playerBGuestTag`
    玩家 B 游客标识摘要，若为正式账号则为空
14. `playerBNickname`
    玩家 B 昵称
15. `playerBResult`
    玩家 B 胜负结果
16. `playerBFinalChips`
    玩家 B 本局结束时筹码结果
17. `createdAt`
    记录创建时间

### MatchRecord 说明

1. `playerType` 需要区分正式账号和游客
2. `MatchRecord` 采用 `playerA / playerB` 双槽位设计
3. 正式账号通过 `playerUserId` 建立关联
4. 游客不做持久化外键关联，仅保存游客标识摘要和昵称
5. `MatchRecord` 只记录整局结果，不记录回合级细节

---

### 4. RoomRuntimeState

用于表示运行期的房间状态。

建议字段：

1. `roomId`
   房间唯一标识
2. `roomCode`
   房间号
3. `status`
   房间状态
4. `createdAt`
   创建时间
5. `players`
   当前玩家列表
6. `readyState`
   准备状态
7. `inGame`
   当前是否在对局中

### RoomRuntimeState 说明

1. 该实体主要存在于运行时内存或房间状态同步中
2. V1.0 不做房间历史持久化

---

### 5. GameRuntimeState

用于表示运行期的对局状态。

建议字段：

1. `matchId`
   当前对局标识
2. `roomId`
   所属房间
3. `roundNumber`
   当前回合数
4. `phase`
   当前阶段
5. `pot`
   当前奖池
6. `currentTurnPlayer`
   当前行动者
7. `players`
   当前对局玩家状态
8. `deckState`
   牌库状态
9. `discardState`
   弃牌堆状态
10. `timers`
    当前计时信息

### GameRuntimeState 说明

1. 该实体用于实时同步，不作为长期历史存档
2. V1.0 不保存完整回合回放

---

## 五、关系定义

V1.0 建议的核心关系如下：

1. `User` 与 `UserGameStats`
   1 对 1

2. `User` 与 `MatchRecord`
   1 对多
   说明：
   一个正式账号可以参与多局对战记录

3. `RoomRuntimeState` 与 `GameRuntimeState`
   1 对 0 或 1
   说明：
   一个房间在某一时刻最多对应一场进行中的对局

---

## 六、字段设计原则

### 账号相关原则

1. `accountName` 必须唯一
2. `nickname` 必须唯一
3. 账号名和昵称必须分离

### 对局记录原则

1. 记录整局，不记录每回合细节
2. 结束原因必须明确
3. 掉线判负与主动退出都计入正式统计

### 游客相关原则

1. 游客昵称由系统生成
2. 游客不做长期持久成长
3. 游客不建立持久化数据库实体
4. 游客仅在运行期保留必要会话信息

---

## 七、哪些数据不落库

V1.0 中，以下内容不作为长期数据库历史数据保存：

1. 房间历史
2. 每回合详细操作过程
3. 每一步下注明细
4. 每次宣称记录
5. 每次质疑详细过程
6. 弃牌堆完整历史
7. 对局完整回放数据

这些内容只存在于运行期状态中，或在对局结束后直接释放。

---

## 八、与 Prisma schema 的对应原则

后续 `apps/server/prisma/schema.prisma` 应遵循以下原则：

1. `User`、`UserGameStats`、`MatchRecord` 应优先落为数据库模型
2. `RoomRuntimeState`、`GameRuntimeState` 默认不强制落为数据库历史模型
3. V1.0 不建立 `GuestSession` 持久化模型
4. 若数据库实现与本文档出现差异，应先修改本文档，再修改 schema

---

## 九、数据库实现约束

以下约束属于 V1.0 的数据库实现规则，虽然未必都由 Prisma schema 直接表达，但服务端实现必须保证一致：

1. 当 `playerAType = REGISTERED` 时：
   1. `playerAUserId` 必须有值
   2. `playerAGuestTag` 必须为空

2. 当 `playerAType = GUEST` 时：
   1. `playerAGuestTag` 必须有值
   2. `playerAUserId` 必须为空

3. 当 `playerBType = REGISTERED` 时：
   1. `playerBUserId` 必须有值
   2. `playerBGuestTag` 必须为空

4. 当 `playerBType = GUEST` 时：
   1. `playerBGuestTag` 必须有值
   2. `playerBUserId` 必须为空

5. `playerAResult` 和 `playerBResult` 只允许使用 V1.0 已定义的胜负枚举值。

6. 正式账号创建后，应同步初始化对应的 `UserGameStats`。

7. `MatchRecord` 只记录整局结果，不允许被当作回合记录使用。

8. `MatchRecord` 应在一局游戏产生明确结束结果后写入，或在整局结束后补全。

9. 掉线判负与主动退出属于有效结束结果，必须计入正式账号统计。

---

## 十、V1.0 一句话总结

V1.0 的数据模型只将正式账号、基础游玩统计和整局对局摘要落库；游客身份和房间对局状态主要保留在运行期，用于支撑首发版本的即时游玩需求。
