// 启动器渲染层:按钮 -> 主进程 IPC;日志/状态 -> 界面
const $ = (id) => document.getElementById(id);
const logEl = $('log');
const dot = $('status-dot');
const statusText = $('status-text');
const statusPort = $('status-port');
const btnStart = $('btn-start');
const btnRestart = $('btn-restart');
const btnStop = $('btn-stop');
const btnOpen = $('btn-open');
const btnQuit = $('btn-quit');
const warmRow = $('warm-row');
const warmBar = $('warm-bar');
const warmNum = $('warm-num');

function appendLog(line, level) {
  const div = document.createElement('div');
  div.className = 'lvl-' + (level || 'info');
  div.textContent = line;
  logEl.appendChild(div);
  // 只保留最近 300 行,防内存膨胀
  while (logEl.childElementCount > 300) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
}

function setButtons(phase) {
  // phase: stopped / starting / ready / error
  btnStart.disabled = !(phase === 'stopped' || phase === 'error');
  btnRestart.disabled = !(phase === 'ready');
  btnStop.disabled = !(phase === 'ready' || phase === 'starting');
  btnOpen.disabled = !(phase === 'ready');
}
function setDot(cls, text) {
  dot.className = 'dot ' + cls;
  statusText.textContent = text;
}

// ---- 事件接线 ----
window.launcher.onLog(({ line, level }) => appendLog(line, level));

window.launcher.onStatus(({ st, port }) => {
  statusPort.textContent = port ? (':' + port) : '';
  switch (st) {
    case 'starting':
      setDot('starting', '服务器启动中…');
      setButtons('starting');
      break;
    case 'ready':
      setDot('ready', '服务运行中');
      setButtons('ready');
      break;
    case 'running':
      setDot('ready', '服务运行中(已接管)');
      setButtons('ready');
      break;
    case 'restarting':
      setDot('starting', '重启中…');
      break;
    case 'stopped':
      setDot('', '已停止');
      setButtons('stopped');
      break;
    case 'error':
      setDot('error', '出错(详见日志)');
      setButtons('error');
      break;
    case 'portBusy':
      setDot('error', '端口 3000 被外部程序占用');
      setButtons('error');
      break;
  }
});

window.launcher.onWarm(({ done, total }) => {
  warmRow.hidden = false;
  warmBar.style.width = Math.round((done / Math.max(total, 1)) * 100) + '%';
  warmNum.textContent = done + '/' + total;
});

// ---- 按钮 ----
btnStart.addEventListener('click', () => window.launcher.start());
btnRestart.addEventListener('click', () => window.launcher.restart());
btnStop.addEventListener('click', () => window.launcher.stop());
btnOpen.addEventListener('click', () => window.launcher.openGallery());
btnQuit.addEventListener('click', () => window.launcher.quitKeepServer());

// cwd 显示
try {
  $('cwd').textContent = 'cwd: ' + window.location.pathname.replace(/[\\/]launcher[\\/]?$/i, '').replace(/^file:(\/\/)?/, '');
} catch {}

appendLog('启动器已打开。点击「▶ 启动」或等待自动检测。', 'info');
