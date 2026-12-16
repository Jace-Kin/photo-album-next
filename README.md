# 溪溪成长影集 · photo-album-next

宝宝成长照片/视频影集，支持时间线浏览、标签筛选、AI 生成描述、音乐播放、分享链接与内网穿透。

## 在线 Demo

GitHub Pages 静态演示（不需要安装、不含真实照片）：

**https://jace-kin.github.io/photo-album-next/**

入口是 `demo-static/`：它用 **与主站完全相同的 `WelcomeClient` / `GalleryClient` / header / 模态 / Tailwind 样式**做 Next.js 静态导出，只把数据换成 `public/data/photos.demo.json` 与 `public/demo/photos/` 的 100 张 CC0 示例图；服务端 action 用 `demo-static/mocks/` 的 no-op 替身。GitHub Actions 在每次 push 到 `master` 时自动构建并部署到 Pages，因此主站前端更新后 demo 会自动保持一致。真实相册仍需本地运行（见下文）。

## 技术栈

- **框架**: Next.js 16.3 (App Router + Turbopack) / React 19.2
- **样式**: Tailwind CSS 4 / framer-motion 12
- **数据库**: Prisma 7 + SQLite (better-sqlite3 / libsql adapter)
- **图像处理**: sharp 0.35 / ffmpeg-static
- **导出**: 单文件 HTML 分享相册 / PDF 成长册 (pdfkit) / 幻灯片视频 / 全量备份包
- **AI**: Agnes / Sapiens vision (agnes-2.5-flash) 云端图像理解(默认关闭,编辑面板首次确认后单次触发)
- **打包**: Electron 41 桌面端(electron-builder)/ Web 双形态
- **鉴权**: 无状态 HMAC-SHA256 签名会话令牌 (`lib/session.ts`)
- **测试**: Vitest 4 (单元) / Playwright (E2E)
- **包管理器**: 仅允许 npm (`preinstall` 钩子强制，pnpm 体系已退场)

## 快速开始

**一键启动（推荐）**: 双击 `start-site.cmd`（内部调用 `start-site.ps1`）。启动器会自动判断磁盘速度选 dev/prod 模式、避让占用端口、自动安装依赖 / 生成 Prisma Client / 补 `.env`、预热图片缓存并自动打开浏览器。运行中支持热键：`R` 重启 / `S` 停止 / `Q` 关窗留服（服务器转入后台继续运行）。

**手动启动**:

```bash
# 1. 安装依赖（npm 专用，preinstall 钩子会拒绝 pnpm/yarn）
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env，至少填入 ADMIN_PASSWORD 和 SESSION_SECRET

# 3. 初始化数据库
npm run db:generate
npm run db:push          # 或 npm run db:migrate 做带版本的迁移
npx tsx scripts/set-admin-password.ts <你的密码>   # 首次运行：创建管理员账号

# 4. 启动开发服务器
npm run dev
# 打开 http://localhost:3000
```

### 演示模式（公开仓库 / 无照片环境）

本仓库只包含代码与 `public/demo/` 下的 CC0 示例素材。真实照片、SQLite 数据库、
真实照片元数据（含私人描述）全部在 `.gitignore` 中，不会进入 git：

| 本地真实数据 | 仓库内示例数据 |
|------|------|
| `public/photos/`（照片/视频） | `public/demo/photos/`（100 张 CC0 示例） |
| `prisma/dev.db`（SQLite） | 无（demo 不查库） |
| `public/data/photos.json`（真实元数据） | `public/data/photos.demo.json`（脱敏示例） |

没有照片时，用 demo 模式启动即可看到完整界面：

```bash
# Git Bash / macOS / Linux
DEMO_MODE=1 npm run dev

# PowerShell
$env:DEMO_MODE='1'; npm run dev
```

demo 模式下 `/home`、`/gallery` 只读、完全跳过 SQLite 与磁盘同步，编辑/上传/删除入口
自动隐藏；示例素材的作者、许可证与原始链接见 `public/demo/CREDITS.md`（全部为 CC0 1.0）。
真实使用时把照片放回 `public/photos/`，不设 `DEMO_MODE` 启动即可。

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

## 导出功能（gallery 三点菜单 → 导出）

导出范围 = 当前筛选结果。面板内可选是否包含实况（Live Photo）动效：

| 类型 | 说明 | 后端路由 |
|------|------|----------|
| **HTML 分享相册** | 单文件 HTML，复刻站内瀑布流排版 + 影集页顶部，图片内嵌 base64，视频自包含，含实况动效（勾选后） | `app/api/export/album` |
| **PDF 成长册** | pdfkit 排版生成 | `app/api/export/book` |
| **幻灯片视频** | ffmpeg 合成，素材归一化 4 并发（约 10s） | `app/api/export/video` |
| **JSON 数据** | 照片元数据 | 前端直接生成 |
| **全量备份包** | 照片 / 数据库 / 配置完整备份，可用 `scripts/restore-backup.ts` 恢复 | `app/api/export/backup` |

## 内网穿透 (Tunnel)

支持 ngrok 和 cloudflared 两种隧道方案，将本机影集暴露到公网（`lib/tunnel-service.ts`）：

- 通过 `/api/tunnel` 接口管理隧道的启动 / 停止 / 状态查询。
- 公网访问自动触发鉴权层，共享链接写操作需有效令牌。

## 测试与 Lint

```bash
npm run test          # Vitest 单次运行（tests/ 下 19 个测试文件）
npm run test:watch    # Vitest 监听模式
npm run test:e2e      # Playwright E2E（e2e/smoke.spec.ts 核心导航冒烟）
npm run lint          # ESLint (eslint-config-next flat config)
npx tsc --noEmit      # 类型检查
```

## 慢盘 / 完整性自检

项目位于 USB 慢盘时，写入中断可能产生"零填充"损坏文件（文件头全 0x00）。提供两个自检脚本：

```bash
node scripts/check-node-modules.js [--fix]   # 扫描 node_modules 损坏包（零填充/解析失败），--fix 删除损坏包后需 npm install 修复
node scripts/check-media-integrity.js        # 扫描 public 下媒体文件（photos/_videothumbs/_motionclips）的零填充损坏
```

启动器 `start-site.ps1` 已内置 node_modules 完整性预检。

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
demo-static/        # GitHub Pages 静态导出：复用主站组件，仅替换 demo 数据
  app/              # 首页 / 画廊静态页面（import @/components 真实组件）
  mocks/            # 静态 demo 的 server-action no-op 替身
  prepare-assets.mjs# 只复制 demo 素材到静态产物，绝不复制真实照片
.github/workflows/pages.yml  # push 到 master 自动构建并部署 Pages
app/
  api/              # 后端路由（photos CRUD、auth、AI、export、collage、tunnel、listen1 音乐代理）
  gallery/          # 影集页
  home/             # 首页（欢迎页 + 轮播）
components/
  gallery/          # 照片网格、模态、流式加载
  editor/           # 上传与编辑面板
  export/           # 导出面板（HTML 相册 / PDF / 视频 / 备份）
  welcome/          # 欢迎页动画与标题
  music/            # 音乐播放器（Listen1 iframe 桥接）
  share/            # 分享链接生成
  filter/           # 标签/日期筛选
  demo/             # demo 模式横幅
lib/
  session.ts        # HMAC 会话令牌签发与验签
  auth.ts           # 鉴权判定（本机放行 / 公网验签）
  services/         # 业务逻辑（photos、motion、sync、thumbnail）
  demo/             # demo 模式数据源（示例 Photo / Carousel / Stats）
  tunnel-service.ts  # ngrok / cloudflared 隧道管理
public/
  photos/           # 真实照片（gitignored，仅本地）
  demo/photos/      # CC0 示例素材（入库）
  data/photos.json  # 真实照片元数据（gitignored，仅本地）
  data/photos.demo.json  # 脱敏示例数据（入库）
prisma/
  schema.prisma     # 数据模型（Photo / Tag / PhotoTag / ShareLink / Settings / DeletedPhoto）
  migrate-from-json.ts  # 旧版 photos.json → SQLite 的一次性迁移脚本
scripts/            # 工具脚本（密码设置、备份恢复、完整性自检、保护文件校验、demo 素材管线）
e2e/                # Playwright E2E
tests/              # Vitest 单元测试
start-site.cmd / start-site.ps1  # 一键启动器（受保护，严禁修改）
```

## 注意事项

- **H: 网络盘性能**: 若项目位于网络盘上，Turbopack dev server 的 `.next/dev` 缓存读写较慢，首次编译耗时显著高于本地 SSD。
- **视频缩略图**: `/_videothumbs/` 路径由 ffmpeg 生成，`next.config.ts` 的 `localPatterns` 已配置为允许该路径下的查询串缓存标记。
- **CORS**: 生产环境下 API 路由的 `Access-Control-Allow-Origin` 已收紧为请求来源 origin（开发环境仍为 `*`）。
