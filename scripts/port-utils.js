const fs = require('fs')
const path = require('path')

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
  return 3000
}

function setPort(port) {
  try {
    fs.writeFileSync(PORT_FILE, String(port))
    console.log(`Port saved: ${port}`)
  } catch (e) {
    console.warn('Failed to write port file:', e.message)
  }
}

function waitForServer(port, maxAttempts = 30, interval = 1000) {
  return new Promise((resolve, reject) => {
    const http = require('http')
    let attempts = 0
    
    function check() {
      const req = http.request({
        hostname: 'localhost',
        port: port,
        path: '/',
        method: 'HEAD',
        timeout: 2000
      }, (res) => {
        if (res.statusCode) {
          resolve(port)
        } else {
          retry()
        }
      })
      
      req.on('error', () => retry())
      req.on('timeout', () => {
        req.destroy()
        retry()
      })
      req.end()
    }
    
    function retry() {
      attempts++
      if (attempts >= maxAttempts) {
        reject(new Error(`Server not ready after ${maxAttempts} attempts`))
      } else {
        setTimeout(check, interval)
      }
    }
    
    check()
  })
}

function scanPortRange(startPort, endPort) {
  return new Promise((resolve) => {
    const net = require('net')
    const results = []
    let checked = 0
    const total = endPort - startPort + 1
    
    for (let port = startPort; port <= endPort; port++) {
      const socket = new net.Socket()
      
      socket.setTimeout(500)
      
      socket.on('connect', () => {
        results.push(port)
        socket.destroy()
        checked++
        if (checked === total) resolve(results)
      })
      
      socket.on('error', () => {
        socket.destroy()
        checked++
        if (checked === total) resolve(results)
      })
      
      socket.on('timeout', () => {
        socket.destroy()
        checked++
        if (checked === total) resolve(results)
      })
      
      socket.connect(port, 'localhost')
    }
  })
}

module.exports = { getPort, setPort, waitForServer, scanPortRange, PORT_FILE }
