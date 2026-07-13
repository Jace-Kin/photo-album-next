const { getPort, waitForServer } = require('./port-utils')

async function startElectron() {
  const { spawn } = require('child_process')
  
  console.log('Detecting Next.js server port...')
  
  const port = getPort()
  console.log(`Found port: ${port}`)
  
  try {
    console.log(`Waiting for server at http://localhost:${port}...`)
    await waitForServer(port, 30, 1000)
    console.log(`✓ Server ready at http://localhost:${port}`)
    
    console.log('Starting Electron...')
    const electronProcess = spawn('npx', ['electron', '.'], {
      stdio: 'inherit',
      shell: true,
      env: {
        ...process.env,
        NEXT_PORT: String(port)
      }
    })
    
    electronProcess.on('error', (err) => {
      console.error('Failed to start Electron:', err)
      process.exit(1)
    })
    
    electronProcess.on('exit', (code) => {
      process.exit(code || 0)
    })
    
  } catch (e) {
    console.error('Failed to connect to server:', e.message)
    process.exit(1)
  }
}

startElectron()
