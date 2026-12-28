# CunningCard V1.0 HTTP 接口定义

## 目标

本文档用于定义 CunningCard V1.0 中非实时能力所使用的 HTTP 接口。

V1.0 的 HTTP 接口主要负责：

1. 正式账号注册
2. 正式账号登录
3. 游客进入
4. 退出登录
5. 获取当前身份信息
6. 获取基础静态内容

V1.0 的对局推进、房间状态和回合同步不走 HTTP，而走实时协议。

---

## 一、接口原则

1. HTTP 只处理非实时业务。
2. 对局内关键操作不通过 HTTP 提交。
3. 返回结构尽量统一。
4. 所有失败请求都应返回稳定错误码。

### 建议统一返回结构

成功：

```json
{
  "success": true,
  "data": {}
}
```

失败：

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "账号或密码错误"
  }
}
```

---

## 二、身份相关接口

### 1. 注册正式账号

`POST /api/v1/auth/register`

用于创建正式账号。

请求体：

```json
{
  "accountName": "player_01",
  "password": "secret123",
  "confirmPassword": "secret123",
  "nickname": "诡牌玩家",
  "securityQuestionId": "question_01",
  "securityAnswer": "answer123",
  "captchaId": "abc123",
  "captchaAnswer": "7K9P"
}
```

成功返回：

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_xxx",
      "accountName": "player_01",
      "nickname": "诡牌玩家",
      "identityType": "REGISTERED"
    }
  }
}
```

说明：

1. 注册成功后可以直接进入登录态。
2. 同时初始化对应的 `UserGameStats`。

### 2. 正式账号登录

`POST /api/v1/auth/login`

用于正式账号登录。

请求体：

```json
{
  "accountName": "player_01",
  "password": "secret123",
  "captchaId": "abc123",
  "captchaAnswer": "7K9P"
}
```

成功返回：

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_xxx",
      "accountName": "player_01",
      "nickname": "诡牌玩家",
      "identityType": "REGISTERED"
    }
  }
}
```

### 3. 游客进入

`POST /api/v1/auth/guest`

用于创建游客会话并进入游戏。

请求体：

```json
{}
```

成功返回：

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "guest_xxx",
      "nickname": "游客A1B2C3",
      "identityType": "GUEST"
    }
  }
}
```

说明：

1. 游客昵称由系统生成。
2. 游客不手动输入昵称。
3. 游客不建立长期持久化账号记录。

### 4. 游客升级为正式账号

`POST /api/v1/auth/upgrade`

用于将当前游客身份升级为正式账号。

请求体：

```json
{
  "accountName": "player_01",
  "password": "secret123",
  "nickname": "诡牌玩家",
  "captchaId": "abc123",
  "captchaAnswer": "7K9P"
}
```

成功返回：

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_xxx",
      "accountName": "player_01",
      "nickname": "诡牌玩家",
      "identityType": "REGISTERED"
    }
  }
}
```

说明：

1. 游客升级后切换为正式账号身份。
2. 不继承游客阶段的长期战绩。

### 5. 退出登录

`POST /api/v1/auth/logout`

用于退出当前身份状态。

请求体：

```json
{}
```

成功返回：

```json
{
  "success": true,
  "data": {}
}
```

### 6. 更改密码

`POST /api/v1/auth/change-password`

用于已登录正式账号修改密码。

请求体：

```json
{
  "currentPassword": "secret123",
  "newPassword": "secret456",
  "confirmNewPassword": "secret456"
}
```

成功返回：

```json
{
  "success": true,
  "data": {}
}
```

### 7. 忘记密码

`POST /api/v1/auth/forgot-password`

用于通过安全问题重置密码。

请求体：

```json
{
  "accountName": "player_01",
  "securityQuestionId": "question_01",
  "securityAnswer": "answer123",
  "newPassword": "secret456",
  "confirmNewPassword": "secret456",
  "captchaId": "abc123",
  "captchaAnswer": "7K9P"
}
```

成功返回：

```json
{
  "success": true,
  "data": {}
}
```

说明：

1. V1.0 采用安全问题方案，不采用短信和邮箱找回。
2. 安全问题题目从固定题库中选择。
3. `securityQuestionId` 必须与账号注册时绑定的问题一致。

### 8. 获取当前身份信息

`GET /api/v1/auth/me`

用于获取当前登录态或游客态信息。

成功返回示例：

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "usr_xxx",
      "accountName": "player_01",
      "nickname": "诡牌玩家",
      "identityType": "REGISTERED"
    },
    "stats": {
      "totalMatches": 12,
      "wins": 7,
      "losses": 5,
      "lastCompletedMatchAt": "2026-04-16T10:00:00.000Z"
    }
  }
}
```

游客态返回示例：

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "guest_xxx",
      "nickname": "游客A1B2C3",
      "identityType": "GUEST"
    },
    "stats": null
  }
}
```

---

## 三、验证码接口

### 1. 获取验证码

`GET /api/v1/auth/captcha`

用于获取图形验证码。

成功返回示例：

```json
{
  "success": true,
  "data": {
    "captchaId": "abc123",
    "captchaImage": "data:image/png;base64,..."
  }
}
```

说明：

1. V1.0 使用简单图形验证码方案。
2. 不接短信验证码。
3. 不接邮箱验证码。

### 2. 获取安全问题题库

`GET /api/v1/auth/security-questions`

用于获取注册、升级账号和忘记密码使用的固定安全问题题库。

成功返回示例：
```json
{
  "success": true,
  "data": {
    "questions": [
      {
        "id": "PRIMARY_SCHOOL_NAME",
        "label": "你小学的名称是？"
      }
    ]
  }
}
```

---

## 四、基础内容接口

### 1. 获取规则内容

`GET /api/v1/content/rules`

用于获取规则页内容或规则版本信息。

成功返回示例：

```json
{
  "success": true,
  "data": {
    "version": "v1.0",
    "updatedAt": "2026-04-16T00:00:00.000Z"
  }
}
```

说明：

1. V1.0 规则页可以先使用前端静态内容。
2. 此接口属于可选接口，用于后续规则版本化。

### 2. 获取首页公告或版本信息

`GET /api/v1/content/bootstrap`

用于获取首页所需的基础展示数据。

成功返回示例：

```json
{
  "success": true,
  "data": {
    "latestVersion": "v1.0",
    "announcement": ""
  }
}
```

说明：

1. 该接口为可选接口。
2. V1.0 若不需要动态公告，可先不实现。

---

## 四之二、健康检查与就绪探针

### 1. 服务存活探针

`GET /api/v1/health`

返回 `200 OK`：

```json
{
  "success": true,
  "data": {
    "status": "ok"
  }
}
```

### 2. 服务就绪探针（含数据库连接检查）

`GET /api/v1/ready`

服务端执行 `SELECT 1` 检测 PostgreSQL 可用性：

- **正常**：返回 `200 OK` 与 `{ "success": true, "data": { "status": "ready", "database": "ok" } }`；
- **异常**：返回 `503 Service Unavailable` 与 `error.code = "SERVICE_UNAVAILABLE"`。

---

## 五、错误码建议

身份与验证码相关接口建议至少支持以下错误码：

1. `INVALID_ACCOUNT_NAME`
2. `INVALID_NICKNAME`
3. `INVALID_PASSWORD`
4. `ACCOUNT_NAME_EXISTS`
5. `NICKNAME_EXISTS`
6. `INVALID_CAPTCHA`
7. `CAPTCHA_EXPIRED`
8. `INVALID_CREDENTIALS`
9. `UNAUTHORIZED`
10. `GUEST_UPGRADE_NOT_ALLOWED`
11. `PASSWORD_CONFIRM_MISMATCH`
12. `INVALID_SECURITY_ANSWER`
13. `SECURITY_QUESTION_REQUIRED`
14. `RATE_LIMITED`（HTTP `429`，响应头携带 `Retry-After` 秒数，用于 `/api/v1/auth` 限流保护）
15. `SERVICE_UNAVAILABLE`（HTTP `503`，`/api/v1/ready` 检测数据库连接不可用时返回）

---

## 六、V1.0 接口范围结论

V1.0 的 HTTP 接口仅负责身份与静态内容，不承担对局中的实时动作处理。

V1.0 首发至少需要以下核心 HTTP 接口：

1. `POST /api/v1/auth/register`
2. `POST /api/v1/auth/login`
3. `POST /api/v1/auth/guest`
4. `POST /api/v1/auth/upgrade`
5. `POST /api/v1/auth/logout`
6. `POST /api/v1/auth/change-password`
7. `POST /api/v1/auth/forgot-password`
8. `GET /api/v1/auth/me`
9. `GET /api/v1/auth/captcha`
10. `GET /api/v1/auth/security-questions`

---

## 七、一句话总结

V1.0 的 HTTP 接口只负责账号、游客身份、验证码和基础内容获取，而房间与对局过程完全交由实时协议处理。
