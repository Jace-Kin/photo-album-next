// 启动器预加载脚本:向渲染层暴露受控 IPC 接口
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  // 事件订阅(日志/状态/预热进度)
  onLog: (cb) => ipcRenderer.on('log', (_, e) => cb(e)),
  onStatus: (cb) => ipcRenderer.on('status', (_, e) => cb(e)),
  onWarm: (cb) => ipcRenderer.on('warm', (_, e) => cb(e)),
  onReadyDetail: (cb) => ipcRenderer.on('readyDetail', (_, e) => cb(e)),
  // 状态拉取(渲染层加载完成时调用,回放主进程已有状态,避免事件竞态丢失)
  getState: () => ipcRenderer.invoke('ui:getState'),
  // 操作
  start: () => ipcRenderer.invoke('ctl:start'),
  restart: () => ipcRenderer.invoke('ctl:restart'),
  stop: () => ipcRenderer.invoke('ctl:stop'),
  quitKeepServer: () => ipcRenderer.invoke('ctl:quitKeepServer'),
  stopAndQuit: () => ipcRenderer.invoke('ctl:stopAndQuit'),
  openGallery: () => ipcRenderer.invoke('ctl:openGallery'),
});
