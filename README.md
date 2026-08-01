# 溪溪成长影集 · photo-album-next

宝宝成长照片/视频影集，支持时间线浏览、标签筛选、AI 生成描述、音乐播放、分享链接与内网穿透。

## 技术栈

- **框架**: Next.js 16.2 (App Router + Turbopack) / React 19.2
- **样式**: Tailwind CSS 4 / framer-motion 12
- **数据库**: Prisma 7 + SQLite (better-sqlite3)
- **图像处理**: sharp 0.35 / ffmpeg-static
- **AI**: Agnes / Sapiens vision (agnes-2.0-flash) 云端图像理解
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

> `SESSION_SECRET` 不配置时，每次重启服务端会使所有已登录会话失效。可用 `openssl rand -hex 32` 生成。

## 鉴权模型

采用两层分级策略（`lib/auth.ts` + `lib/auth-guard.ts`）：

- **本机 / 内网来源**: 写操作放行，无需登录。判定基于 `Host` / `X-Forwarded-For` 头。
- **公网 / 隧道来源**: 所有写接口要求有效的 `admin_token` 签名令牌（HMAC-SHA256 + 过期校验 + 常量时间比较），堵住分享后被直接 POST 的绕过。

登录流程: `POST /api/auth/login` 校验凭据后签发 `admin_token` cookie，后续写操作由 `isAuthenticated(request)` 验签。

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
npm run db:push        # 同步 schema 到数据库（无迁移记录）
npm run db:migrate     # 创建并应用迁移
npm run db:studio      # 打开 Prisma Studio 可视化
npm run db:seed        # 播种初始数据
```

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
