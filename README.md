# 溪溪成长影集 · photo-album-next

宝宝成长照片/视频影集，支持时间线浏览、标签筛选、AI 生成描述、音乐播放、分享链接与内网穿透。

## 技术栈

- **框架**: Next.js 16.2 (App Router + Turbopack) / React 19.2
- **样式**: Tailwind CSS 4 / framer-motion 12
- **数据库**: Prisma 7 + SQLite (better-sqlite3)
- **图像处理**: sharp 0.35 / ffmpeg-static
- **AI**: Agnes / Sapiens vision (agnes-2.5-flash) 云端图像理解(默认关闭,编辑面板首次确认后单次触发)
- **打包**: Electron 41 桌面端(electron-builder)/ Web 双形态
- **鉴权**: 无状态 HMAC-SHA256 签名会话令牌 (`lib/session.ts`)
- **测试**: Vitest 4

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env，至少填入 ADMIN_PASSWORD 和 SESSION_SECRET

# 3. 初始化数据库
npm run db:generate
npm run db:push          # 或 npm run db:migrate 做带版本的迁移
npm run db:seed          # 首次运行，播种管理员账号与默认设置

# 4. 启动开发服务器
npm run dev
# 打开 http://localhost:3000
```

### 环境变量

| 变量 | 说明 | 默认 |
|------|------|------|
| `DATABASE_URL` | SQLite 路径 | `file:./prisma/dev.db` |
| `PHOTOS_DIR` | 照片存储目录 | `public/photos` |
| `ADMIN_USERNAME` | 管理员用户名 | `admin` |
| `ADMIN_PASSWORD` | 管理员密码（首次初始化写入） | — |
| `SESSION_SECRET` | 会话令牌 HMAC 密钥（>=32 字节，生产必须配置） | — |
| `AGNES_API_KEY` | Agnes AI 图像理解 API key | — |
| `IMAGE_COMPRESS_WIDTH` | 上传图片最大宽度 | `2400` |
| `IMAGE_COMPRESS_QUALITY` | 压缩质量 | `80` |
| `MAX_UPLOAD_SIZE_MB` | 单文件大小上限 | `50` |
| `NEXT_PUBLIC_APP_URL` | 站点 URL | `http://localhost:3000` |

> 跨机器必配: .env 不入库,换机器/重部署时若忘配 SESSION_SECRET,生产每次重启会用进程内随机密钥,所有已登录会话立即失效(多 worker 部署下各 worker 密钥不一致还会导致登录后写操作 401)。部署前务必生成固定值: openssl rand -hex 32 ,写入 .env 的 SESSION_SECRET。

## 鉴权模型

采用两层分级策略（`lib/auth.ts` + `lib/auth-guard.ts`）：

- **本机 / 内网来源**: 写操作放行，无需登录。判定基于 `Host` / `X-Forwarded-For` 头。
- **公网 / 隧道来源**: 所有写接口要求有效的 `admin_token` 签名令牌（HMAC-SHA256 + 过期校验 + 常量时间比较），堵住分享后被直接 POST 的绕过。

### 账号角色

令牌携带角色(admin / visitor),按用户名分派(见 app/api/auth/login/route.ts):

| 角色 | 用户名 | 浏览 | 写操作 / 敏感只读(tunnel) |
|------|--------|------|---------------------------|
| 管理员 | admin | 是 | 放行 |
| 访问者 | visitor | 是 | 403 拒绝(无编辑权) |

密码脚本(只改本地 SQLite,不入库):

```bash
npx tsx scripts/set-admin-password.ts <密码>     # 设置/重置管理员密码
npx tsx scripts/set-visitor-password.ts <密码>   # 设置/重置访问者密码
```

登录流程: POST /api/auth/login 校验凭据后签发带角色的 admin_token cookie,写操作由 requireAdmin(request) 按角色判定(admin 放行 / visitor 403 / 无 token 401)。

## 打包与部署

```bash
# 生产构建
npm run build

# 启动生产服务器
npm run start

# 低内存环境 (1GB)
npm run build:low-memory
npm run start:low-memory
```

### Electron 桌面端

桌面端内嵌启动 Next server(electron/main.js),保留全部 server 功能(Prisma、API、隧道、鉴权),非静态导出:

```bash
# 开发(并行起 next dev + electron 窗口)
npm run electron:dev

# 生产打包(先 next build 再 electron-builder)
npm run electron:build
```

- 生产模式 spawn next start,开发模式 spawn next dev --turbopack
- 复用 Electron 自带 node(ELECTRON_RUN_AS_NODE=1),不依赖系统 PATH
- 照片/视频/动态片段以 extraResources 外置(不进 asar,避免 2GB+ 包体)
- 原生模块(sharp / better-sqlite3 / ffmpeg-static / @prisma)用 asarUnpack 解包
- 单实例锁:第二窗口聚焦已有窗口而非抢端口

## 内网穿透 (Tunnel)

支持 ngrok 和 cloudflared 两种隧道方案，将本机影集暴露到公网（`lib/tunnel-service.ts`）：

- 通过 `/api/tunnel` 接口管理隧道的启动 / 停止 / 状态查询。
- 公网访问自动触发鉴权层，共享链接写操作需有效令牌。

## 测试与 Lint

```bash
npm run test          # Vitest 单次运行
npm run test:watch    # Vitest 监听模式
npm run lint          # ESLint (eslint-config-next flat config)
npx tsc --noEmit      # 类型检查
```

## 常用 Prisma 命令

```bash
npm run db:generate   # 生成 Prisma Client
npm run db:push       # 同步 schema 到数据库（无迁移记录,仅本地快速试验用）
npm run db:migrate    # 创建并应用迁移（正式变更走这条）
npm run db:studio     # 打开 Prisma Studio 可视化
npm run db:seed       # 播种初始数据
```

### Schema 变更流程（2026-08 起启用迁移基线）

`prisma/migrations/0001_init` 是以 2026-08-25 的 schema 快照建立的基线迁移，已对现有
dev.db 标记为 applied（未执行 DDL，数据无损）。此后改 `schema.prisma` 一律走：

```bash
npm run db:migrate    # 生成并应用增量迁移,SQL 入库可追溯、可在新机器重放
```

不再用 `db:push` 做正式变更（它不留演进记录,换机/升级时无法重建历史）。

## 项目结构

```
app/
  api/              # 后端路由（photos CRUD、auth、AI、tunnel、listen1 音乐代理）
  gallery/          # 影集页
  page.tsx          # 首页（欢迎页 + 轮播）
components/
  gallery/          # 照片网格、模态、流式加载
  editor/           # 上传与编辑面板
  welcome/          # 欢迎页动画与标题
  music/            # 音乐播放器
  share/            # 分享链接生成
  filter/           # 标签/日期筛选
lib/
  session.ts        # HMAC 会话令牌签发与验签
  auth.ts           # 鉴权判定（本机放行 / 公网验签）
  services/         # 业务逻辑（photos、motion、sync、thumbnail）
  tunnel-service.ts  # ngrok / cloudflared 隧道管理
prisma/
  schema.prisma     # 数据模型（Photo / Tag / PhotoTag / ShareLink / Settings / DeletedPhoto）
  seed.ts           # 初始数据
```

## 注意事项

- **H: 网络盘性能**: 若项目位于网络盘上，Turbopack dev server 的 `.next/dev` 缓存读写较慢，首次编译耗时显著高于本地 SSD。
- **视频缩略图**: `/_videothumbs/` 路径由 ffmpeg 生成，`next.config.ts` 的 `localPatterns` 已配置为允许该路径下的查询串缓存标记。
- **CORS**: 生产环境下 API 路由的 `Access-Control-Allow-Origin` 已收紧为请求来源 origin（开发环境仍为 `*`）。
