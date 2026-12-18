# Phase 3：P2 房间健壮性与鉴权安全加固清单

- **目标**：消除 Colyseus 房间身份冒充风险、修复并发断线覆盖与定时器泄漏隐患，并加固 HTTP 鉴权接口的异常与状态校验。
- **前置依赖**：建议在 Phase 1、Phase 2 之后执行，不改变玩法规则本身。

---

## 3.1 Colyseus 房间身份鉴权（禁止信任客户端直传身份）

### 现象与根因
- `MatchRoom.onJoin()`（`apps/server/src/rooms/match-room.ts` L206-224）直接读取客户端 `JoinOptions` 中的 `authId`、`identityType`、`displayName`，未实现 `onAuth()`。
- 任意客户端只要直连 WebSocket，即可伪造任意已注册用户的 `authId` 或任意 `displayName` 加入对局，不仅可冒名顶替，还会把战绩（`UserGameStats` / `MatchRecord`）写入被冒充用户的数据库记录中。

### 涉及文件
- `apps/server/src/rooms/match-room.ts`（新增 `onAuth`、调整 `onJoin`）
- `apps/server/src/modules/auth/auth.tokens.ts` & `apps/server/src/modules/auth/auth.router.ts`（如需提供 WS token/ticket 或解析 Cookie）
- `apps/web/src/services/realtime.ts` & `apps/web/src/stores/connection.ts`（如前端与后端跨域时 WebSocket 是否能自动携带 `httpOnly` Cookie，需核对）

### 建议方案
1. **方式 A（推荐，兼容跨域/同域）**：增加一个轻量鉴权签发或直接校验机制：
   - 若前端与后端同域（或确认浏览器 WS 握手携带 `cc_auth` Cookie），在 `MatchRoom.onAuth(client, _options, context)` 中从 `context.token` 或升级请求头 `Cookie` 解析 `cc_auth` 并调用 `authTokens.verify()`；
   - 若考虑本地开发 `5174` → `2567`（不同端口在现代浏览器同属 `localhost` 同站，WS 握手会附带 `SameSite=Lax` Cookie，但若使用不同域名部署会受限），可增加 `GET /api/v1/auth/ws-token`（通过已验证的 Cookie 换取短效 JWT），由 `connection.ts` 在 `create`/`join`/`joinOrCreate` 时作为 `token` 传入并在 `onAuth` 验签。
2. 服务端根据验签后的 `AuthPayload`：
   - 若为 `Registered`，通过 Prisma 查询 `User` 确认 `status === ACTIVE`，从数据库取真实 `nickname` 与 `userId`；
   - 若为 `Guest`，直接取签名载荷中的 `guestId` 与 `nickname`；
   - `onJoin` 使用 `onAuth` 返回的可信上下文覆盖玩家信息，忽略客户端提交的伪造字段。

### 验收标准
- 未登录（无有效 Cookie / token）直接调用 Colyseus `join`/`create` 被拒绝；
- 客户端手动篡改 `options.authId` / `options.displayName` 无效，服务端始终以验签身份为准。

---

## 3.2 双人同时断线与重连状态隔离

### 现象与根因
- `MatchRoom`（`apps/server/src/rooms/match-room.ts` L162-163）仅使用单个实例字段：
  ```ts
  private reconnectingSeat: PlayerSeat | null = null;
  private reconnectingPreviousStatus: PlayerRuntimeStatus | null = null;
  private reconnectCountdownInterval: ReturnType<typeof setInterval> | null = null;
  ```
- 若玩家 A 断线进入 30s 等待后，玩家 B 在这 30s 内也发生网络波动断线，`startReconnectWait()` 与 `onLeave()` 会直接覆盖 `reconnectingSeat`、`reconnectingPreviousStatus` 和 `reconnectCountdownInterval`，导致先断线玩家的原始状态丢失、重连倒计时和恢复逻辑错乱。

### 涉及文件
- `apps/server/src/rooms/match-room.ts`（L157、L162-163、`onLeave` L263-303、`startReconnectWait`、`restorePlayerConnection`、`handleReconnectTimeout`、`resetMatchContext`）

### 建议方案
1. 将单值状态改为按 `PlayerSeat` 存储的 `Map`：
   - `private readonly disconnectedPlayers = new Map<PlayerSeat, { previousStatus: PlayerRuntimeStatus | null; secondsLeft: number; timer: ReturnType<typeof setInterval> | null }>()`
2. `rejectIfReconnectPending()` 改为判断 `this.disconnectedPlayers.size > 0`。
3. 某座位重连恢复（`restorePlayerConnection(seat)`）时，仅清理该座位的条目与计时器；仅当 `this.disconnectedPlayers.size === 0`（双方均已在线）时，才调用 `resumePausedFlow()` 恢复牌局倒计时。
4. 若某座位重连超时，清理该座位并按规则判负（若双人都超时则房内无人后自动销毁）。

### 验收标准
- 单人断线再重连恢复正常（行为不退化）；
- 模拟 A 断线后 B 也断线：
  - A 先重连时，房间仍保持暂停等待 B；
  - B 也重连后，双方状态准确还原并恢复当前阶段倒计时；
  - 任一方超时能正确触发结算与清理。

---

## 3.3 房间生命周期清理与非法操作拦截

### 现象与根因
1. **缺少 `onDispose()`**：`MatchRoom` 中有 `startCountdownTimeout`、`roundTransitionTimeout`、`phaseTimeout`、`phaseCountdownInterval`、`reconnectCountdownInterval` 以及 `schedulePlayerCleanup` 创建的匿名 `setTimeout`（`apps/server/src/rooms/match-room.ts` L1588-1597）。若房间被 Colyseus 异常销毁或双方同时掉线销毁，残留定时器仍可能触发回调操作已销毁房间。
2. **`handleReady` / `handleUnready` 缺状态拦截**：`apps/server/src/rooms/match-room.ts` L326-370 未检查 `this.state.roomStatus`，对局进行中若收到协议消息（如恶意/延迟包）会错误修改 `player.isReady` 并触发 `syncRoomStatus()`。

### 涉及文件
- `apps/server/src/rooms/match-room.ts`（L153-158、L326-370、L1588-1597、新增 `onDispose()`）

### 建议方案
1. 为 `schedulePlayerCleanup` 保存 `cleanupTimeouts = new Map<PlayerSeat, ReturnType<typeof setTimeout>>()`，并在 `resetMatchContext` 与新方法 `onDispose()` 中统一清理所有 `Timeout` 和 `Interval`。
2. 在 `handleReady()` 与 `handleUnready()` 入口增加校验：仅当 `this.state.roomStatus === RoomStatus.Waiting || this.state.roomStatus === RoomStatus.Readying` 时允许切换准备状态，否则返回 `ErrorCode.InvalidPhase`。

### 验收标准
- 对局进行中（`RoomStatus.Playing`）发送 `client:room.ready` / `unready` 返回 `INVALID_PHASE`，不破坏房间状态；
- 房间销毁时无残留定时器报错或悬挂句柄。

---

## 3.4 HTTP 鉴权接口安全、禁用态校验与全局错误处理

### 现象与根因
1. **未校验 `User.status`**：`schema.prisma` 定义了 `UserStatus { ACTIVE, DISABLED }`，但 `auth.service.ts`（`login`、`getMe`、`changePassword`、`forgotPassword`）查询用户时未读取/检查 `status`，`DISABLED` 账号仍可登录和继续使用已有 Token。
2. **缺少请求体防御校验**：`auth.service.ts`（L99、L123、L182 等）直接对 `input.accountName`、`input.captchaId`、`input.securityAnswer` 等调用 `.length`、`.trim()`。当请求体缺字段或传入非字符串时，会直接抛出未捕获 `TypeError`。
3. **Express 缺少统一错误处理与 Cookie `secure` 写死**：
   - 实测当 Prisma 或路由抛出异常时，Express 5 默认返回 HTML 错误页而非文档约定的 `{ success: false, error: { code, message } }` JSON；
   - `auth.http.ts`（L11、L21）将 Cookie `secure: false` 写死，在生产 HTTPS 环境下应可配置。

### 涉及文件
- `apps/server/src/modules/auth/auth.service.ts`
- `apps/server/src/modules/auth/auth.http.ts`（L7-24）
- `apps/server/src/app/create-app.ts`（添加统一 error middleware）
- `apps/server/src/config/env.ts`（按需增加 `cookieSecure` 或基于 `NODE_ENV === "production"` / `APP_URL.startsWith("https://")` 推导）

### 建议方案
1. 在 `auth.service.ts` 中对关键输入做基础类型守卫（确保为非空字符串），校验失败返回 400 统一错误码；
2. `login`、`getMe`、`changePassword`、`forgotPassword` 查询补充 `status`，遇到 `UserStatus.DISABLED` 返回 `403`（登录/恢复时拒绝）或 `401`（会话失效）；
3. `setAuthCookie` / `clearAuthCookie` 的 `secure` 改为读取环境判定（本地 `http` 开发保持 `false`，`https` 生产为 `true`）；
4. 在 `create-app.ts` 路由之后挂载 Express 全局错误处理中间件，兜底返回统一 `ApiError` JSON 并打印服务端错误日志。

### 验收标准
- 传空对象 `{}` 调用 `/register`、`/login`、`/forgot-password` 均稳定返回 `400` JSON 错误响应，不返回 500 HTML；
- 将测试账号数据库 `status` 改为 `DISABLED` 后，登录被拒且 `/me` 返回未授权/禁用提示；
- 未捕获异常统一返回 JSON 格式错误，不暴露堆栈给前端。

---

## 3.5 登录后统计数据同步

### 现象与根因
- `apps/web/src/stores/auth.ts`（`login` L151-159）登录成功后仅 `setAuthState(result.data.user, null)`，将 `stats` 置为 `null`。
- 虽然 `LandingPage.vue` 在打开账号弹窗时会兜底请求一次 `hydrateSession()`，但其他页面或后续直接使用 `authStore.stats` 时会短暂拿不到统计值。

### 涉及文件
- `apps/web/src/stores/auth.ts`（L151-159）

### 建议方案
- 登录成功后顺带调用 `await hydrateSession()`（或由 `/api/v1/auth/login` 直接返回 `stats`，保持前后端一致即可）。

### 验收标准
- 正式账号登录完成后，无需先打开账号弹窗，`authStore.stats` 即同步填充对局统计数据。

---

## 本阶段落地状态

- `apps/server/src/config/env.ts` & `apps/server/src/modules/auth/auth.http.ts`：Cookie `secure` 支持按环境推导或通过 `COOKIE_SECURE` 覆盖；
- `apps/server/src/modules/auth/captcha.service.ts`、`auth.service.ts`、`app/create-app.ts`：补齐入参类型守卫、`UserStatus === "ACTIVE"` 禁用态拦截与 Express 统一 JSON 错误处理；
- `apps/server/src/rooms/match-room.ts`：实现 `onAuth()` 验签服务端身份、`disconnectedSeats` 按座位隔离双人断线重连、`onDispose()` 与 `playerCleanupTimeouts` 定时器清理、以及 `Playing`/`Finished` 状态下的 `ready`/`unready` 拦截；
- `apps/web/src/stores/auth.ts` & `apps/web/src/services/realtime.ts`：登录/注册后同步 `hydrateSession()` 拉取战绩统计，并补充实时鉴权失败中文提示。
