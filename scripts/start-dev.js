const { spawn, execSync } = require('child_process')
const path = require('path')
const fs = require('fs')
const os = require('os')
const { setPort, waitForServer } = require('./port-utils')

const DEFAULT_PORT = parseInt(process.env.PORT, 10) || 3000

function getSystemMemoryGB() {
  return Math.round(os.totalmem() / (1024 * 1024 * 1024))
}

function getDeviceProfile() {
  const totalMemoryGB = getSystemMemoryGB()
  const cpus = os.cpus()
  const cpuCores = cpus.length
  
  let profile = 'high'
  let memoryLimit = null
  
  if (totalMemoryGB >= 16 && cpuCores >= 8) {
    profile = 'high'
    memoryLimit = null
  } else if (totalMemoryGB >= 8 && cpuCores >= 4) {
    profile = 'medium-high'
    memoryLimit = null
  } else if (totalMemoryGB >= 4) {
    profile = 'medium'
    memoryLimit = 1024
  } else {
    profile = 'low'
    memoryLimit = 512
  }
  
  return {
    profile,
    totalMemoryGB,
    cpuCores,
    memoryLimit
  }
}

function removeLockFile() {
  const lockPath = path.join(__dirname, '..', '.next', 'dev', 'lock')
  try {
    if (fs.existsSync(lockPath)) {
      fs.unlinkSync(lockPath)
      console.log('Removed stale lock file')
    }
  } catch (e) {
    console.warn('Failed to remove lock file:', e.message)
  }
}

function generateFonts() {
  try {
    console.log('Generating font configurations...')
    execSync('node scripts/generate-fonts.js', {
      cwd: path.join(__dirname, '..'),
      stdio: 'inherit'
    })
    console.log('Font configurations generated successfully')
  } catch (e) {
    console.warn('Failed to generate fonts:', e.message)
  }
}

async function startDev() {
  removeLockFile()
  generateFonts()
  
  const deviceProfile = getDeviceProfile()
  console.log(`\n=== Device Profile ===`)
  console.log(`Memory: ${deviceProfile.totalMemoryGB} GB`)
  console.log(`CPU Cores: ${deviceProfile.cpuCores}`)
  console.log(`Profile: ${deviceProfile.profile}`)
  console.log(`Memory Limit: ${deviceProfile.memoryLimit ? deviceProfile.memoryLimit + ' MB' : 'Unlimited'}`)
  console.log(`======================\n`)
  
  console.log(`Starting Next.js development server on port ${DEFAULT_PORT}...`)
  
  let nodeArgs = []
  if (deviceProfile.memoryLimit) {
    nodeArgs.push(`--max-old-space-size=${deviceProfile.memoryLimit}`)
  }
  
  const nextArgs = ['next', 'dev', '--turbopack', '-p', String(DEFAULT_PORT)]
  
  if (deviceProfile.profile === 'low') {
    console.log('Low-end device detected: Enabling additional optimizations...')
  } else if (deviceProfile.profile === 'high' || deviceProfile.profile === 'medium-high') {
    console.log('High-end device detected: Using full performance mode...')
  }
  
  const spawnArgs = nodeArgs.length > 0 
    ? [...nodeArgs, ...nextArgs]
    : nextArgs
  
  const nextProcess = spawn('npx', spawnArgs, {
    stdio: 'inherit',
    shell: true,
    cwd: path.join(__dirname, '..')
  })
  
  nextProcess.on('error', (err) => {
    console.error('Failed to start Next.js:', err)
    process.exit(1)
  })
  
  try {
    await waitForServer(DEFAULT_PORT, 60, 1000)
    setPort(DEFAULT_PORT)
    console.log(`\n✓ Server ready at http://localhost:${DEFAULT_PORT}`)
  } catch (e) {
    console.error('Server failed to start:', e.message)
    process.exit(1)
  }
}

startDev()
