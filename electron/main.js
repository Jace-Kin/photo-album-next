// Electron 桌面主进程:内嵌启动 Next.js server 后弹出窗口加载本机页面。
// 项目重依赖 server 端(Prisma/SQLite、API routes、隧道、middleware 鉴权),
// 不能静态导出(output:'export' 会废掉所有写 API),故采用「spawn next server + BrowserWindow.loadURL」方案。
//
// 模式切换:
//   生产(默认或 ELECTRON_IS_DEV=0):spawn next start -p 3000
//   开发(ELECTRON_IS_DEV=1):       spawn next dev --turbopack -p 3000
//
// 复用 Electron 自带 node:用 process.execPath + ELECTRON_RUN_AS_NODE=1 跑 next CLI,
// 不依赖系统 PATH 的 node/npx,打包后同样可用(只要包内含 node_modules/next 与 .next)。

const { app, BrowserWindow, shell } = require("electron")
const childProcess = require("child_process")
const http = require("http")
const path = require("path")

// 端口只接受纯数字且在合法区间,防环境变量注入异常参数(spawn 已 shell:false,双保险)。
const PORT = (function () {
  const p = parseInt(process.env.PORT || "3000", 10)
  return Number.isInteger(p) && p >= 1 && p <= 65535 ? p : 3000
})()
const isDev = process.env.ELECTRON_IS_DEV === "1" || process.env.NODE_ENV === "development"
// 探测/加载地址固定为本机回环 + 上方校验过的端口,不含任何外部输入(无 SSRF 面)。
const URL = "http://localhost:" + PORT + "/home"
let nextProc = null
let mainWindow = null

// 只探测模块级固定的本机 URL（http://localhost:PORT/home），函数不接收 URL 参数。
function waitLocalServer(timeoutMs) {
  timeoutMs = timeoutMs || 60000
  return new Promise(function (resolve) {
    const start = Date.now()
    function probe() {
      const req = http.get(URL, function (res) {
        res.resume()
        if (res.statusCode && res.statusCode < 500) return resolve(true)
        if (Date.now() - start >= timeoutMs) return resolve(false)
        setTimeout(probe, 600)
      })
      req.on("error", function () {
        if (Date.now() - start >= timeoutMs) return resolve(false)
        setTimeout(probe, 600)
      })
      req.setTimeout(3000, function () { req.destroy(new Error("probe-timeout")) })
    }
    probe()
  })
}

function nextCwd() {
  if (app.isPackaged) return app.getAppPath()
  return path.resolve(__dirname, "..")
}

function startNextServer() {
  const cwd = nextCwd()
  const nextCli = path.join(cwd, "node_modules", "next", "dist", "bin", "next")
  const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: "1" })
  nextProc = childProcess.fork(nextCli, isDev
    ? ["dev", "--turbopack", "-p", String(PORT)]
    : ["start", "-p", String(PORT)], {
    cwd: cwd,
    env: env,
    stdio: "ignore",
    windowsHide: true,
    detached: true,
  })
  nextProc.on("exit", function (code) {
    if (!app.isQuitting) console.error("[electron] Next server exited (code=" + code + ")")
  })
  nextProc.on("error", function (err) {
    console.error("[electron] 启动 Next server 失败:", err.message)
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    backgroundColor: "#0a0a0a",
    title: "My Princess Photo Album",
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  })
  mainWindow.webContents.setWindowOpenHandler(function (details) {
    shell.openExternal(details.url)
    return { action: "deny" }
  })
  mainWindow.once("ready-to-show", function () { mainWindow.show() })
  mainWindow.on("closed", function () { mainWindow = null })
}

app.whenReady().then(async function () {
  if (!app.requestSingleInstanceLock()) { app.quit(); return }
  startNextServer()
  createWindow()
  mainWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(
    '<html><head><meta charset="utf-8"><title>启动中</title><style>html,body{margin:0;height:100%;display:flex;align-items:center;justify-content:center;background:#0a0a0a;color:#e5e7eb;font-family:system-ui,"Microsoft YaHei",sans-serif;font-size:14px}</style></head><body>正在启动影集服务…</body></html>'
  ))
  const ok = await waitLocalServer(isDev ? 120000 : 90000)
  if (!ok || !mainWindow || mainWindow.isDestroyed()) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(
        '<html><body style="font-family:sans-serif;padding:2em">服务启动超时,请检查本机端口 ' + PORT + ' 是否被占用,或手动运行 npm run build 后重试。</body></html>'
      ))
    }
    return
  }
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.loadURL(URL)
})

app.on("before-quit", function () {
  app.isQuitting = true
  if (nextProc && !nextProc.killed) {
    try { nextProc.kill() } catch (e) {}
    nextProc = null
  }
})

app.on("second-instance", function () {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  }
})

app.on("window-all-closed", function () { app.quit() })