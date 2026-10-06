// 启动器渲染层:状态/活动流/按钮接线
const $ = (id) => document.getElementById(id);

const els = {
  dot: $('status-dot'), statusText: $('status-text'), statusPort: $('status-port'),
  heroNum: $('hero-num'), openLink: $('open-link'), lanVal: $('lan-val'),
  modeVal: $('mode-val'), elapsedVal: $('elapsed-val'),
  feed: $('feed'), warm: $('warm'), warmBar: $('warm-bar'), warmPct: $('warm-pct'),
  btnStart: $('btn-start'), btnRestart: $('btn-restart'), btnStop: $('btn-stop'),
  btnOpen: $('btn-open'), btnQuit: $('btn-quit'),
};

function feedItem(msg, level = 'info') {
  const t = new Date().toTimeString().slice(0, 8);
  const div = document.createElement('div');
  div.className = 'feed-item lvl-' + level;
  const time = document.createElement('span');
  time.className = 'feed-time'; time.textContent = t;
  const msgEl = document.createElement('span');
  msgEl.className = 'feed-msg'; msgEl.textContent = msg;
  div.append(time, msgEl);
  els.feed.appendChild(div);
  while (els.feed.childElementCount > 200) els.feed.removeChild(els.feed.firstChild);
  els.feed.scrollTop = els.feed.scrollHeight;
}
function setPhase(phase) {
  // stopped / starting / ready / restarting / error / running / portBusy
  els.btnStart.disabled = !(phase === 'stopped' || phase === 'error');
  els.btnRestart.disabled = phase !== 'ready' && phase !== 'running';
  els.btnStop.disabled = phase !== 'ready' && phase !== 'starting' && phase !== 'running';
  els.btnOpen.disabled = phase !== 'ready' && phase !== 'running';
}
function setDot(cls, text) {
  els.dot.className = 'status-dot ' + cls;
  els.statusText.textContent = text;
}

// ---- 主进程事件 ----
window.launcher.onLog(({ line, level }) => feedItem(line, level));

window.launcher.onReadyDetail(({ count, lan, port, elapsed }) => {
  els.heroNum.textContent = count;
  els.openLink.textContent = 'http://localhost:' + port + '/home';
  els.openLink.href = 'http://localhost:' + port + '/home';
  els.lanVal.textContent = lan ? 'http://' + lan + ':' + port + '/home' : '—';
  els.modeVal.textContent = 'prod';
  els.elapsedVal.textContent = elapsed + 's';
});

window.launcher.onStatus(({ st, port }) => {
  els.statusPort.textContent = port ? ':' + port : '';
  switch (st) {
    case 'starting':  setDot('starting', '服务器启动中…'); setPhase('starting');
                      els.modeVal.textContent = '—'; break;
    case 'ready':     setDot('ready', '服务运行中'); setPhase('ready'); break;
    case 'running':   setDot('ready', '服务运行中(已接管)'); setPhase('running'); break;
    case 'restarting':setDot('starting', '重启中…'); break;
    case 'stopped':   setDot('stopped', '已停止'); setPhase('stopped');
                      els.modeVal.textContent = '—'; break;
    case 'error':     setDot('error', '出错,详见活动'); setPhase('error'); break;
    case 'portBusy':  setDot('error', '端口被外部程序占用'); setPhase('error'); break;
  }
});

window.launcher.onWarm(({ done, total }) => {
  els.warm.hidden = false;
  const pct = Math.round((done / Math.max(total, 1)) * 100);
  els.warmBar.style.width = pct + '%';
  els.warmPct.textContent = pct + '%';
});

// ---- 按钮 ----
els.btnStart.addEventListener('click', () => window.launcher.start());
els.btnRestart.addEventListener('click', () => window.launcher.restart());
els.btnStop.addEventListener('click', () => window.launcher.stop());
els.btnOpen.addEventListener('click', () => window.launcher.openGallery());
els.btnQuit.addEventListener('click', () => window.launcher.quitKeepServer());
els.openLink.addEventListener('click', (e) => { e.preventDefault(); window.launcher.openGallery(); });

// 主进程推送就绪详情(端口/局域网/耗时)
window.launcher.onStatus(function wrapper(e) {
  if (e.st === 'ready') {
    els.openLink.textContent = 'http://localhost:' + e.port + '/home';
    els.openLink.href = 'http://localhost:' + e.port + '/home';
    els.modeVal.textContent = 'prod';
  }
  // 就绪时主进程还会发一条局域网地址日志,此处不再重复处理
});
feedItem('启动器已打开', 'info');
