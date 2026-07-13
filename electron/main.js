const { app, BrowserWindow } = require('electron')
const path = require('path')
const fs = require('fs')

const PORT_FILE = path.join(__dirname, '..', '.port')

function getPort() {
  try {
    if (fs.existsSync(PORT_FILE)) {
      const port = parseInt(fs.readFileSync(PORT_FILE, 'utf-8').trim(), 10)
      if (!isNaN(port) && port > 0 && port < 65536) {
        return port
      }
    }
  } catch (e) {
    console.warn('Failed to read port file:', e.message)
  }
  return process.env.NEXT_PORT || 3000
}

function createWindow() {
  const port = getPort()
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true
    },
    title: '溪溪成长影集',
    show: false
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  const serverUrl = `http://localhost:${port}`
  console.log(`Loading app from: ${serverUrl}`)
  mainWindow.loadURL(serverUrl)

  mainWindow.on('closed', () => {
    console.log('Window closed')
  })
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  console.log('App is quitting...')
})
