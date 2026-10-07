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

function feedItem(msg, level = 'info', tMs) {
  const t = new Date(tMs || Date.now()).toTimeString().slice(0, 8);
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
window.launcher.onLog(({ line, level, t }) => feedItem(line, level, t));

function applyDetail(d) {
  if (!d) return;
  els.heroNum.textContent = d.count;
  els.openLink.textContent = 'http://localhost:' + d.port + '/home';
  els.openLink.href = 'http://localhost:' + d.port + '/home';
  els.lanVal.textContent = d.lan ? 'http://' + d.lan + ':' + d.port + '/home' : '—';
  els.modeVal.textContent = 'prod';
  els.elapsedVal.textContent = d.elapsed + 's';
}

function applyStatus({ st, port }) {
  if (els.statusPort) els.statusPort.textContent = port ? ':' + port : '';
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
}

function applyWarm(w) {
  if (!w) return;
  els.warm.hidden = false;
  const pct = Math.round((w.done / Math.max(w.total, 1)) * 100);
  els.warmBar.style.width = pct + '%';
  els.warmPct.textContent = pct + '%';
}

window.launcher.onStatus(applyStatus);
window.launcher.onReadyDetail(applyDetail);
window.launcher.onWarm(applyWarm);

// ---- 按钮(防御式绑定:元素缺失只跳过,不让整页脚本崩掉) ----
const on = (el, fn) => { if (el) el.addEventListener('click', fn); };
on(els.btnStart, () => window.launcher.start());
on(els.btnRestart, () => window.launcher.restart());
on(els.btnStop, () => window.launcher.stop());
on(els.btnOpen, () => window.launcher.openGallery());
on(els.btnQuit, () => window.launcher.quitKeepServer());
on(els.openLink, (e) => { e.preventDefault(); window.launcher.openGallery(); });

// 启动时拉取主进程已有状态回放:修复"接管运行中服务器"等只推送一次的场景
// (推送早于本页监听注册时事件会永久丢失,表现为卡在"正在初始化")
(async () => {
  const s = await window.launcher.getState();
  for (const item of s.logs || []) feedItem(item.line, item.level, item.t);
  applyStatus({ st: s.phase, port: s.port });
  applyWarm(s.warm);
  applyDetail(s.detail);
})();
