// 溪溪成长影集 · 启动器(Electron 桌面窗口版)
//
// 职责:管理 Next 服务器子进程(启动/重启/停止/日志/就绪探测/图片预热),
//       并用桌面窗口替代控制台输出。与 start-site.cmd(控制台版)管理的是
//       同一个服务器,二者可互换使用。
//
// 关键设计(均来自控制台版实测教训):
//  · 服务器 stdio 重定向到日志文件(不经父进程管道):父进程退出后子进程
//    不会因管道断裂而崩溃,"仅关窗服务器续跑"才可靠。
//  · 服务器用独立进程启动(非 job object 绑定):Electron 窗口关闭后服务器存活。
//  · 就绪探测用 TcpClient 探端口 + 裸 HTTP 状态行:慢盘上首次页面渲染要 30~100s,
//    拿页面响应当健康检查会把渲染耗时算进"启动等待"。
//  · 环回白名单:HTTP 探测只允许 127.0.0.1/localhost/http,不接受外部输入(SSRF 防护)。
//  · 只允许一个启动器实例;服务器已在运行时复用而不是重复启动。

const { app, BrowserWindow, ipcMain } = require('electron');
const { spawn, exec } = require('child_process');
const net = require('net');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const LOG_DIR = path.join(ROOT, '.dev-logs');
const NEXT_BIN = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
const NODE_EXE = process.execPath; // electron 自带的 node(ELECTRON_RUN_AS_NODE 时)或系统 node
const WARM_CONCURRENCY = 4;

// ---------- 全局状态 ----------
const startTick = Date.now();
const state = {
  serverProc: null,      // Next 服务器子进程
  port: 3000,
  mode: 'prod',
  serverStoppedByUs: false,
  autoRestarts: 0,
  restarting: false,     // 防止重启期间重复触发
  warmRunning: false,
  win: null,
  phase: 'init',         // 最近一次状态(渲染层加载完成后经 ui:getState 拉取,防丢事件)
  logs: [],              // 活动流环形缓冲(容量 200)
  warm: null,            // 预热进度 { done, total }
  detail: null,          // 就绪详情 { count, lan, port, elapsed }
};
const MAX_AUTO_RESTARTS = 5;

// ---------- 工具 ----------
function log(line, level = 'info') {
  state.logs.push({ line, level, t: Date.now() });
  if (state.logs.length > 200) state.logs.shift();
  if (state.win && !state.win.isDestroyed()) {
    state.win.webContents.send('log', { line, level, t: Date.now() });
  }
  // 同时落盘,便于排查(与控制台版的 .dev-logs 保持一致)
  try {
    fs.appendFileSync(path.join(LOG_DIR, 'launcher-ui.log'), `[${new Date().toISOString()}] ${line}\n`);
  } catch {}
}
function sendStatus(st, extra = {}) {
  state.phase = st;
  if (state.win && !state.win.isDestroyed()) {
    state.win.webContents.send('status', { st, port: state.port, ...extra });
  }
}

function findFreePort(start, count = 21) {
  return new Promise((resolve) => {
    let p = start;
    function tryOne() {
      const srv = net.createServer();
      srv.once('error', () => {
        p += 1;
        if (p >= start + count) return resolve(0);
        tryOne();
      });
      srv.listen(p, '127.0.0.1', () => {
        srv.close(() => resolve(p));
      });
    }
    tryOne();
  });
}

/** 端口是否有进程监听 */
function portInUse(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port }, () => { s.destroy(); resolve(true); });
    s.on('error', () => resolve(false));
    s.setTimeout(1500, () => { s.destroy(); resolve(false); });
  });
}

/** 裸 socket HTTP 探测:只读状态行,精确超时(不用 fetch,避免慢盘 body 挂住)。
 *  安全:仅环回地址、固定 http、端口范围校验,不接受任何外部输入(SSRF 防护)。 */
function httpAlive(port, timeoutMs = 3000) {
  return new Promise((resolve) => {
    if (port < 1 || port > 65535) return resolve(false);
    const req = `GET / HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`;
    const sock = net.connect({ host: '127.0.0.1', port });
    let buf = '';
    sock.setTimeout(timeoutMs);
    sock.on('connect', () => sock.write(req));
    sock.on('data', (d) => {
      buf += d.toString('ascii');
      if (buf.includes('\r\n')) {
        const m = buf.match(/HTTP\/1\.[01]\s+(\d{3})/);
        sock.destroy();
        resolve(!!m && +m[1] >= 200 && +m[1] < 400);
      }
    });
    sock.on('timeout', () => { sock.destroy(); resolve(false); });
    sock.on('error', () => resolve(false));
  });
}

/** 杀掉监听指定端口的进程树(复用检测:仅当命令行属于本项目时才动手) */
function killByPort(port) {
  return new Promise((resolve) => {
    // PowerShell 查 PID + 命令行,避免 wmic(已弃用)
    const cmd = `Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique`;
    exec(`powershell -NoProfile -Command "${cmd.replace(/"/g, '\\"')}"`, { windowsHide: true }, (e, stdout) => {
      const pids = (stdout || '').split(/\r?\n/).map(s => parseInt(s.trim(), 10)).filter(n => n > 0);
      let killed = false;
      let pending = pids.length;
      const done = () => { if (--pending <= 0) resolve(true); };
      if (pending === 0) return resolve(false);
      for (const pid of pids) {
        exec(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`,
          { windowsHide: true }, (e2, so) => {
            const cl = (so || '').toString();
            if (cl.includes('photo-album-next') && /next(\\|\/)dist(\\|\/)bin(\\|\/)next|next-server/.test(cl)) {
              exec(`taskkill /T /F /PID ${pid}`, { windowsHide: true }, () => done());
            } else { done(); }
          });
      }
    });
  });
}

// ---------- 服务器生命周期 ----------
function serverSpawn(mode, port) {
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const logOut = path.join(LOG_DIR, `server-${stamp}.log`);
  const logErr = path.join(LOG_DIR, `server-${stamp}.err`);
  fs.mkdirSync(LOG_DIR, { recursive: true });

  const sub = mode === 'dev' ? 'dev' : 'start';
  // stdio 重定向到日志文件:不经父进程管道,启动器退出后服务器不会因管道断裂崩溃
  const out = fs.openSync(logOut, 'a');
  const err = fs.openSync(logErr, 'a');
  // 关键:Electron 里 process.execPath 是 electron.exe 而非 node。
  // 必须设 ELECTRON_RUN_AS_NODE=1 让它按纯 Node 运行,否则会把 next CLI
  // 当成 Electron 应用入口加载(影集 electron/main.js 同款做法)。
  const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' });
  const proc = spawn(process.execPath, [NEXT_BIN, sub, '-p', String(port), '-H', '0.0.0.0'], {
    cwd: ROOT,
    env,
    windowsHide: true,
    detached: true,          // 脱离父进程:启动器关闭后服务器继续跑(Q 语义)
    stdio: ['ignore', out, err],
  });
  fs.closeSync(out); fs.closeSync(err);
  log(`服务器已启动 PID=${proc.pid} (${sub} :${port})`);
  return proc;
}

function killProcTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  try { process.kill(-proc.pid); } catch {}          // 负 PID = 进程组(unix);Windows 忽略
  try { exec(`taskkill /T /F /PID ${proc.pid}`, { windowsHide: true }); } catch {}
}

async function waitReady(port, timeoutSec, onTick) {
  const deadline = Date.now() + timeoutSec * 1000;
  let portOpen = false;
  while (Date.now() < deadline) {
    if (!state.serverProc || state.serverProc.exitCode !== null) return false;
    if (!portOpen) {
      portOpen = await new Promise((r) => {
        const s = net.connect({ host: '127.0.0.1', port }, () => { s.destroy(); r(true); });
        s.on('error', () => r(false));
        s.setTimeout(400, () => { s.destroy(); r(false); });
      });
    }
    if (portOpen) {
      // 裸 HTTP 状态行探测(环回白名单内)
      if (await httpAlive(port, 3000)) return true;
      await new Promise(r => setTimeout(r, 300));
    } else {
      const sec = Math.round((Date.now() - (deadline - timeoutSec * 1000)) / 1000);
      if (sec >= 5 && sec % 5 === 0) onTick && onTick(sec);
      await new Promise(r => setTimeout(r, 400));
    }
  }
  return false;
}

async function startServer({ restart = false } = {}) {
  if (state.restarting) return;
  state.restarting = true;
  state.serverStoppedByUs = false;
  try {
    // 1) 端口:复用检测(属于本项目的 next 进程占着 3000 → 先停掉;外部进程占用 → 换端口)
    let port = 3000;
    if (await portInUse(port)) {
      log(`端口 ${port} 被占用,检查是否为本项目服务器...`);
      // 尝试杀掉本项目旧实例(仅当命令行匹配)
      const killed = await new Promise((resolve) => {
        exec(`powershell -NoProfile -Command "Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique"`,
          { windowsHide: true }, (e, stdout) => {
            const pids = (stdout || '').split(/\r?\n/).map(s => parseInt(s.trim(), 10)).filter(n => n > 0);
            let pending = pids.length;
            if (pending === 0) return resolve(false);
            for (const pid of pids) {
              exec(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`,
                { windowsHide: true }, (e2, so) => {
                  const cl = (so || '').toString();
                  if (cl.includes('photo-album-next') && /next(\\|\/)dist(\\|\/)bin(\\|\/)next|next-server/.test(cl)) {
                    exec(`taskkill /T /F /PID ${pid}`, { windowsHide: true }, () => resolve(true));
                  } else if (--pending <= 0) resolve(false);
                });
            }
          });
      });
      if (killed) {
        log('旧实例已停止');
        await new Promise(r => setTimeout(r, 2000));
      } else {
        port = await findFreePort(3000);
        log(`端口 3000 被外部进程占用,改用 ${port}`);
      }
    }
    state.port = port;

    // 2) 启动
    sendStatus('starting', { port });
    log(`启动服务器 (prod :${port})...`);
    state.serverProc = serverSpawn(state.mode, port);
    sendStatus('starting', { port, pid: state.serverProc.pid });

    // 3) 就绪
    const ready = await waitReady(port, 180, (sec) => log(`等待 Next.js 监听 ${sec}s`));
    if (!ready) {
      log('服务器未在时限内就绪');
      killProcTree(state.serverProc);
      state.serverProc = null;
      sendStatus('error', { port });
      return;
    }
    state.autoRestarts = 0;
    log(`服务已就绪 :${port}`);
    sendStatus('ready', { port });

    // 就绪后取照片总数与局域网地址,推给 UI 卡片
    pushReadyDetail(port);

    // 4) 预热(后台,不阻塞 UI)
    warmup(port);

    // 5) 崩溃自动重启(最多 5 次)
    state.serverProc.once('exit', (code) => {
      if (state.serverStoppedByUs || state.restarting) return;
      log(`服务器进程意外退出(code=${code})`);
      if (state.autoRestarts < MAX_AUTO_RESTARTS) {
        state.autoRestarts++;
        log(`5 秒后自动重启(${state.autoRestarts}/${MAX_AUTO_RESTARTS})...`);
        sendStatus('restarting', { port });
        setTimeout(() => {
          if (state.serverStoppedByUs) return;
          state.serverProc = serverSpawn(state.mode, port);
          waitReady(port, 150, null).then(ok => {
            if (ok) { log('自动重启成功'); sendStatus('ready', { port }); warmup(port); }
            else { log('自动重启失败'); sendStatus('error', { port }); }
          });
        }, 5000);
      } else {
        log('已连续失败 5 次,停止自动重启');
        sendStatus('error', { port });
      }
    });
  } finally {
    state.restarting = false;
  }
}

/** 就绪后取照片总数与局域网地址,推给 UI 卡片(启动与接管两条路径共用) */
function pushReadyDetail(port) {
  (async () => {
    let count = '—';
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/photos`);
      const d = await r.json();
      const arr = Array.isArray(d) ? d : (d.photos || d.data || []);
      if (arr.length) count = String(arr.length);
    } catch {}
    const os = require('os');
    const nets = os.networkInterfaces();
    // 优先真实局域网网段;198.18.* 是 Clash/VPN 虚拟 TUN 网卡,展示出来用户无法访问
    const rank = (addr) => addr.startsWith('192.168.') ? 0 : addr.startsWith('10.') ? 1
      : /^172\.(1[6-9]|2\d|3[01])\./.test(addr) ? 2 : 3;
    let lan = '';
    for (const k of Object.keys(nets)) {
      for (const v of nets[k] || []) {
        if (v.family === 'IPv4' && !v.internal && (!lan || rank(v.address) < rank(lan))) lan = v.address;
      }
    }
    const startedSec = Math.round((Date.now() - startTick) / 1000);
    state.detail = { count, lan, port, elapsed: startedSec };
    if (state.win && !state.win.isDestroyed()) {
      state.win.webContents.send('readyDetail', state.detail);
    }
  })();
}

function stopServer() {
  state.serverStoppedByUs = true;
  if (state.serverProc) { killProcTree(state.serverProc); state.serverProc = null; }
  log('服务器已停止');
  sendStatus('stopped', {});
}

// ---------- 图片预热(并发 4,进度回报 UI) ----------
async function warmup(port) {
  if (state.warmRunning) return;
  state.warmRunning = true;
  try {
    log('图片预热: 拉取影集首屏...');
    const res = await fetch(`http://127.0.0.1:${port}/gallery`);
    const html = await res.text();
    const seen = new Set();
    for (const m of html.matchAll(/\/_next\/image\?[^"'\\\s]+/g)) {
      seen.add(m[0].replace(/&amp;/g, '&'));
    }
    const urls = [...seen];
    if (!urls.length) { log('预热: 页面无优化图片'); state.warmRunning = false; return; }
    log(`图片预热: ${urls.length} 张,并发 ${WARM_CONCURRENCY}`);
    state.warm = { done: 0, total: urls.length };
    sendStatus('warming', { total: urls.length, done: 0 });

    let ok = 0, fail = 0;
    for (let i = 0; i < urls.length; i += WARM_CONCURRENCY) {
      const batch = [];
      const end = Math.min(i + WARM_CONCURRENCY - 1, urls.length - 1);
      for (let j = i; j <= end; j++) {
        batch.push(fetch(`http://127.0.0.1:${port}${urls[j]}`).then(r => { r.body?.cancel(); return r.ok; }).catch(() => false));
      }
      const rs = await Promise.all(batch);
      ok += rs.filter(Boolean).length;
      fail += rs.length - rs.filter(Boolean).length;
      state.warm = { done: Math.min(end + 1, urls.length), total: urls.length };
      if (state.win && !state.win.isDestroyed()) {
        state.win.webContents.send('warm', state.warm);
      }
    }
    log(`预热完成 ${ok}/${urls.length} ${fail ? '失败 ' + fail : ''}`);
    state.warm = { done: urls.length, total: urls.length };
    if (state.win && !state.win.isDestroyed()) {
      state.win.webContents.send('warm', state.warm);
    }
  } catch (e) {
    log(`预热跳过: ${e.message}`);
  } finally {
    state.warmRunning = false;
  }
}

// ---------- Electron 生命周期 ----------
let quitting = false;         // true = 连服务器一起退(S);false = 服务器续跑(Q/关窗)
function createWindow() {
  state.win = new BrowserWindow({
    width: 860,
    height: 640,
    minWidth: 760,
    minHeight: 560,
    backgroundColor: '#0d0d0d',
    title: '溪溪成长影集 · 启动器',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  state.win.loadFile(path.join(__dirname, 'ui.html'));
}

const gotLock = app.requestSingleInstanceLock('photo-album-launcher');
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (state.win) { if (state.win.isMinimized()) state.win.restore(); state.win.focus(); }
  });

  app.whenReady().then(() => {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    createWindow();

  // 启动时:检测 3000 是否已有本项目服务器;有则接管控制,无则自动启动
  (async () => {
    const inUse = await portInUse(3000);
    if (inUse) {
      state.port = 3000;
      // 判断是不是本项目服务器:命令行含项目路径且是 next 入口
      exec(`powershell -NoProfile -Command "$c = Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess; if ($c) { (Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c)).CommandLine }"`,
        { windowsHide: true }, (e, stdout) => {
          const cl = (stdout || '').toString();
          const ours = cl.includes('photo-album-next') && /next(\\|\/)dist(\\|\/)bin(\\|\/)next|next-server/.test(cl);
          if (ours) {
            log(`检测到服务器已在运行(端口 3000),直接接管控制`);
            sendStatus('running', { port: 3000 });
            pushReadyDetail(3000);
          } else {
            log('端口 3000 被外部程序占用');
            sendStatus('portBusy', { port: 3000 });
          }
        });
    } else {
      // 与控制台版行为一致:启动器打开即自动启动服务器
      sendStatus('starting', { port: 3000 });
      await startServer();
    }
  })();
  });

  // X 关窗 = Q 语义:服务器后台续跑
  app.on('window-all-closed', () => {
    // 不停服务器,仅退出启动器
    app.quit();
  });

  // IPC:渲染层按钮
  ipcMain.handle('ui:getState', () => ({
    phase: state.phase, port: state.port, logs: state.logs,
    warm: state.warm, detail: state.detail,
  }));
  ipcMain.handle('ctl:start', async () => { await startServer(); return true; });
  ipcMain.handle('ctl:restart', async () => {
    stopServer();
    await new Promise(r => setTimeout(r, 2000));
    await startServer({ restart: true });
    return true;
  });
  ipcMain.handle('ctl:stop', () => {
    stopServer();
    return true;
  });
  ipcMain.handle('ctl:quitKeepServer', () => {
    quitting = false;               // 服务器续跑
    if (state.win) state.win.close();
    app.quit();
    return true;
  });
  ipcMain.handle('ctl:stopAndQuit', () => {
    stopServer();
    quitting = true;
    if (state.win) state.win.close();
    app.quit();
    return true;
  });
  ipcMain.handle('ctl:openGallery', () => {
    const { shell } = require('electron');
    shell.openExternal(`http://localhost:${state.port}/home`);
    return true;
  });

  app.on('before-quit', () => {
    // X 关窗或退出时:Q 语义由按钮显式表达;默认【保留服务器】(与关窗一致)。
    // 若用户按过 S(已停),这里无事可做。
  });
}
