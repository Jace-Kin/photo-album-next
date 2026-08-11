# 管理员账号使用细则 · photo-album-next

> 维护:智行 AI Codex Agent · 对应代码:`lib/auth.ts` `lib/auth-guard.ts` `lib/session.ts` `lib/rateLimiter.ts` `app/api/auth/login/route.ts`
> 最近更新:2026-08-10

本项目是一个**本机/内网自用**的宝宝影集。写操作(上传/删除/排序/设欢迎语/AI打标/开隧道)在**本机局域网直连**时可免登录;一旦经**隧道(ngrok/cloudflared)暴露到公网**,则强制要求管理员登录。本文说明账号的现状、首次设置、日常使用与安全边界。

---

## 一、默认账号密码是什么

**简短回答:项目出厂没有可用的默认管理员账号。**

调查结论(2026-08-10 实测 DB):
- `Settings` 表实际行 `id = "default"`、`adminUsername = "admin"`、`adminHash = NULL`(空、无法登录)
- 历史代码里 `initializeAdmin` 函数定义了但**没有任何地方调用**,因此从未自动建过账号
- 此前版本还有一个隐蔽 bug:`lib/auth.ts` 查 `where: { id: 'admin' }` 而实际行 id 是 `"default"`,导致即便设了密码也登不进 —— 该 bug 已于本次修复

所以你需要按下一节**首次设置一次密码**,之后才能登录。

---

## 二、首次设置密码(一次性,约 1 分钟)

### 前置:确保 schema 与 DB 同步
因为本轮新增了 `Settings.enableCloudAI` 字段,且修了 id 不匹配,先同步一次:

```powershell
npx prisma db push
```
这会把新字段落到 SQLite 并自动 `prisma generate` 更新 Prisma Client 类型。

### 设置管理员密码
```powershell
npx tsx scripts\set-admin-password.ts 你的新密码
```
- 用户名固定为 `admin`(代码里 `id="default"` 行的 `adminUsername`)
- 密码用 **PBKDF2-SHA256 + 随机 salt + 10万轮** 哈希后写库,明文不入库不入日志
- 要求密码长度 ≥ 6 位
- 成功输出:`✓ 管理员账号已设置/更新:用户名 admin,密码已用 PBKDF2 哈希落盘。`

### 重启 dev server
```powershell
npm run dev
```
重启使鉴权相关模块加载最新代码。

---

## 三、日常登录与登出

### 登录
- 前端:进入编辑模式时若被要求登录,会引导到登录界面
- 直接调 API:`POST /api/auth/login`,body `{ "username": "admin", "password": "你的密码" }`
- 成功后服务端设置 `admin_token` cookie(`httpOnly` + `sameSite=lax`,生产下 `secure`,7 天有效),后续写请求自动携带

### 登出
`DELETE /api/auth/login` 或清除 `admin_token` cookie。

### 会话特征
- Token 是 **HMAC-SHA256 签名的无状态令牌**,服务端按 `SESSION_SECRET` 验签,不落库
- 有效期 7 天,过期需重新登录
- 登出仅清 cookie;Token 本身无服务端撤销列表(无状态设计的取舍)

---

## 四、什么时候需要登录、什么时候免登录

鉴权判定见 `lib/auth.ts` 的 `isAuthenticated` / `lib/auth-guard.ts` 的 `requireAdminOrThrow`:

| 访问来源 | 是否需登录 | 说明 |
|---|---|---|
| 本机 `localhost` / `127.0.0.1` / `::1` | **否** | 直连,无 `x-forwarded-for` 头,视为自用 |
| 内网 `192.168.x.x` / `10.x.x.x` / `172.16-31.x.x` | **否** | 同上,局域网自用放行 |
| 隧道(ngrok/cloudflared 等公网域名) | **是** | 有 `x-forwarded-for` 头,判定为经代理、可能公网来源,强制 `admin_token` |
| 任何伪造 `Host: localhost` 的隧道请求 | **是** | P0-1 修复后不再受 Host 头欺骗,隧道必带 `x-forwarded-for` 即拒绝放行 |

> `x-forwarded-for` 判定逻辑:该头存在即视为"经反向代理/隧道",不再按本机放行。本机/内网直连无此头(浏览器不设),照旧免登录。

---

## 五、密码与登录的渲染层

- 登录**有速率限制**:同一 IP 15 分钟最多 10 次尝试(`loginLimiter`),超限返回 `429` + `Retry-After: 900`
- 密码哈希:**PBKDF2-SHA256 / 10万轮 / 随机 16 字节 salt**,存储格式 `pbkdf2$100000$<saltHex>$<hashHex>`
- 比对用 `timingSafeEqual` 恒定时间比较,堵时序侧信道
- 老格式(裸 SHA-256 无盐)的存量密码仍可登录,**成功后自动透明升级**到 PBKDF2 —— 旧管理员下次登录即升级,无需手动迁移
- 限流是**进程内内存级** Map,多实例部署失效;本机单实例自用无影响

---

## 六、安全边界与注意事项

### 必须配置(生产/开隧道时)
- **`SESSION_SECRET`**(`.env`):HMAC 签名密钥。未配则 dev 用不安全默认值、生产用进程内随机密钥(重启即所有登录失效)。建议:`openssl rand -hex 32` 生成后写入 `.env`
- **`AGNES_API_KEY`**(`.env`):云端 AI 才需要,留空则 AI 功能显示"未配置"
- `.env` 已在 `.gitignore`,切勿提交;`.env.example` 仅作模板

### tunnel 使用注意
- 开 tunnel(ngrok/cloudflared) 的那一刻项目即上公网,**必须已设管理员密码**,否则写操作任意人可做
- `GET /api/tunnel` 整段(含 `action=config` 吐 ngrok authtoken)已加鉴权,未登录返回 401
- 给亲友发"只读链接"走 ShareModal 的 share 模式(不暴露写入口),不要直接发管理域名+账号

### 云端 AI 隐私开关
- `Settings.enableCloudAI` 默认 `false`:关闭时即便配了 `AGNES_API_KEY`,`/api/ai/describe|tags` 也返回 403 前置拒绝,**不外传照片**
- 仅在编辑面板点"启用云端 AI"并 `confirm` 确认"照片将上传智行云 Agnes"后才开启
- 服务端与前端双重闸:关时按钮变"启用云端 AI",开启后变生成;API 侧 `isCloudAIEnabled()` 兜底

---

## 七、忘记密码怎么办

重新跑一次设置脚本即可覆盖(无需知道旧密码):

```powershell
npx tsx scripts\set-admin-password.ts 新密码
```

旧 Token 不会主动失效(无状态),但旧密码已无法通过校验,持有旧 Token 的人只要 Token 未过 7 天仍可操作 —— 如需立即失效,改 `SESSION_SECRET` 重启即可让所有 Token 失效。

---

## 八、故障排查

| 现象 | 可能原因 | 处理 |
|---|---|---|
| 任何密码都登不进 | 未跑 `set-admin-password.ts`,`adminHash` 仍为 NULL | 跑设置脚本设密码 |
| 设了密码仍登不进 | schema 未同步 / Prisma Client 未 generate | `npx prisma db push` 后重启 dev |
| 本机能用,隧道上报 401 | tunnel 必须登录,这是 P0-1 修复后的正确行为 | 先设密码再登录,或用 share 只读链接 |
| 登录返回 429 | 同 IP 15 分钟超 10 次尝试 | 等 15 分钟,或重启 dev 重置内存限流(单实例) |
| 重启后所有登录失效 | 生产未配 `SESSION_SECRET`,用了进程内随机密钥 | `.env` 配 `SESSION_SECRET` |
| AI 按钮显示"启用云端 AI" | `enableCloudAI=false`(默认) | 点按钮确认开启;关则在 `.env` 配 `AGNES_API_KEY` |
| AI 按钮显示"AI 未配置" | `.env` 未配 `AGNES_API_KEY` | 配置 key 重启 |

---

## 九、关键文件索引

| 关注点 | 文件 |
|---|---|
| 本机判定 / 密码哈希 / verifyCredentials / initializeAdmin | `lib/auth.ts` |
| server action 鉴权 | `lib/auth-guard.ts` |
| session token 签发与验签 | `lib/session.ts` |
| 登录路由 + 限流 | `app/api/auth/login/route.ts` |
| 限流器 / loginLimiter | `lib/rateLimiter.ts` |
| AI 云端开关端点 | `app/api/settings/ai/route.ts` |
| AI 云端开关判定 | `lib/ai/agnes.ts`(`getAIStatus` / `isCloudAIEnabled`) |
| 设密码脚本 | `scripts/set-admin-password.ts` |

---

> 本细则基于 2026-08-10 的代码状态。密码哈希、限流、id 对齐等项均为本轮会审后修复;若鉴权链路后续变更,请同步更新本文。
