import { spawn, ChildProcess } from 'child_process'
import { promisify } from 'util'
import { exec } from 'child_process'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { fileURLToPath } from 'url'

const execAsync = promisify(exec)

export interface TunnelStatus {
  ngrok: {
    installed: boolean
    path: string | null
    running: boolean
    url: string | null
    source: 'system' | 'builtin' | null
  }
  cloudflared: {
    installed: boolean
    path: string | null
    running: boolean
    url: string | null
    source: 'system' | 'builtin' | null
  }
}

export interface TunnelConfig {
  ngrok?: {
    authtoken?: string
    domain?: string
  }
  cloudflared?: {
    tunnelId?: string
    credentialsFile?: string
  }
}

let ngrokProcess: ChildProcess | null = null
let cloudflaredProcess: ChildProcess | null = null

const CONFIG_DIR = path.join(os.homedir(), '.photo-album')
const CONFIG_FILE = path.join(CONFIG_DIR, 'tunnel-config.json')

function getProjectRoot(): string {
  const possiblePaths = [
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    path.resolve(process.cwd(), '../..'),
  ]
  
  if (typeof __dirname !== 'undefined') {
    possiblePaths.push(
      path.resolve(__dirname, '..'),
      path.resolve(__dirname, '../..'),
      path.resolve(__dirname, '../../..')
    )
  }
  
  for (const p of possiblePaths) {
    const binDir = path.join(p, 'bin')
    if (fs.existsSync(binDir)) {
      return p
    }
    const publicDir = path.join(p, 'public')
    if (fs.existsSync(publicDir)) {
      return p
    }
  }
  
  return process.cwd()
}

function getBuiltinCloudflaredPath(): string | null {
  const platform = process.platform
  const arch = process.arch
  
  let filename: string
  if (platform === 'win32') {
    filename = 'cloudflared-windows-amd64.exe'
  } else if (platform === 'darwin') {
    filename = arch === 'arm64' ? 'cloudflared-darwin-arm64' : 'cloudflared-darwin-amd64'
  } else if (platform === 'linux') {
    filename = 'cloudflared-linux-amd64'
  } else {
    return null
  }
  
  const projectRoot = getProjectRoot()
  const possibleBinDirs = [
    path.join(projectRoot, 'bin'),
    path.join(process.cwd(), 'bin'),
    path.resolve('./bin'),
  ]
  
  for (const binDir of possibleBinDirs) {
    const binaryPath = path.join(binDir, filename)
    if (fs.existsSync(binaryPath)) {
      const stats = fs.statSync(binaryPath)
      if (stats.size > 1000000) {
        console.log('Found builtin cloudflared at:', binaryPath)
        return binaryPath
      }
    }
  }
  
  console.log('Builtin cloudflared not found. Checked paths:', possibleBinDirs)
  return null
}

function ensureConfigDir(): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true })
  }
}

export function getConfig(): TunnelConfig {
  try {
    ensureConfigDir()
    if (fs.existsSync(CONFIG_FILE)) {
      const content = fs.readFileSync(CONFIG_FILE, 'utf-8')
      return JSON.parse(content)
    }
  } catch (error) {
    console.error('Failed to read tunnel config:', error)
  }
  return {}
}

export function saveConfig(config: TunnelConfig): void {
  try {
    ensureConfigDir()
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2))
  } catch (error) {
    console.error('Failed to save tunnel config:', error)
  }
}

async function checkCommandExists(command: string): Promise<{ exists: boolean; path: string | null }> {
  const isWindows = process.platform === 'win32'
  const checkCmd = isWindows ? 'where' : 'which'
  
  try {
    const { stdout } = await execAsync(`${checkCmd} ${command}`, {
      timeout: 5000
    })
    const trimmed = stdout.trim()
    if (trimmed) {
      return { exists: true, path: trimmed.split('\n')[0] }
    }
  } catch {
    // Command not found
  }
  
  // Check common installation paths on Windows
  if (isWindows) {
    const commonPaths = [
      path.join(os.homedir(), 'AppData', 'Local', 'ngrok', 'ngrok.exe'),
      path.join(os.homedir(), '.ngrok', 'ngrok.exe'),
      path.join('C:', 'Program Files', 'ngrok', 'ngrok.exe'),
      path.join(os.homedir(), 'AppData', 'Local', 'cloudflared', 'cloudflared.exe'),
      path.join(os.homedir(), '.cloudflared', 'cloudflared.exe'),
    ]
    
    for (const p of commonPaths) {
      if (fs.existsSync(p)) {
        return { exists: true, path: p }
      }
    }
  }
  
  return { exists: false, path: null }
}

async function checkNgrokRunning(): Promise<{ running: boolean; url: string | null }> {
  try {
    const response = await fetch('http://127.0.0.1:4040/api/tunnels', {
      signal: AbortSignal.timeout(2000)
    })
    
    if (response.ok) {
      const data = await response.json()
      const tunnels = data.tunnels || []
      const httpTunnel = tunnels.find((t: { proto: string }) => t.proto === 'https' || t.proto === 'http')
      if (httpTunnel) {
        return { running: true, url: httpTunnel.public_url }
      }
    }
  } catch {
    // ngrok not running
  }
  return { running: false, url: null }
}

async function checkCloudflaredRunning(): Promise<{ running: boolean; url: string | null }> {
  try {
    const response = await fetch('http://127.0.0.1:45678/metrics', {
      signal: AbortSignal.timeout(2000)
    })
    
    if (response.ok) {
      return { running: cloudflaredProcess !== null, url: null }
    }
  } catch {
    // cloudflared not running with metrics
  }
  return { running: cloudflaredProcess !== null, url: null }
}

export async function getTunnelStatus(): Promise<TunnelStatus> {
  const builtinCloudflared = getBuiltinCloudflaredPath()
  const [ngrokCheck, cloudflaredCheck, ngrokRunning, cloudflaredRunning] = await Promise.all([
    checkCommandExists('ngrok'),
    checkCommandExists('cloudflared'),
    checkNgrokRunning(),
    checkCloudflaredRunning(),
  ])
  
  const cloudflaredInstalled = !!builtinCloudflared || cloudflaredCheck.exists
  const cloudflaredPath = builtinCloudflared || cloudflaredCheck.path
  const cloudflaredSource = builtinCloudflared ? 'builtin' : (cloudflaredCheck.exists ? 'system' : null)
  
  return {
    ngrok: {
      installed: ngrokCheck.exists,
      path: ngrokCheck.path,
      running: ngrokRunning.running,
      url: ngrokRunning.url,
      source: ngrokCheck.exists ? 'system' : null,
    },
    cloudflared: {
      installed: cloudflaredInstalled,
      path: cloudflaredPath,
      running: cloudflaredRunning.running,
      url: cloudflaredRunning.url,
      source: cloudflaredSource,
    },
  }
}

export async function startNgrok(port: number = 3000): Promise<{ success: boolean; url: string | null; error: string | null }> {
  const status = await getTunnelStatus()
  
  if (!status.ngrok.installed) {
    return { success: false, url: null, error: 'ngrok 未安装，请先安装 ngrok' }
  }
  
  if (status.ngrok.running) {
    return { success: true, url: status.ngrok.url, error: null }
  }
  
  const config = getConfig()
  const ngrokPath = status.ngrok.path || 'ngrok'
  
  try {
    const args = ['http', String(port)]
    
    if (config.ngrok?.authtoken) {
      args.unshift('authtoken', config.ngrok.authtoken, '&&', ngrokPath)
    }
    
    if (config.ngrok?.domain) {
      args.push('--domain', config.ngrok.domain)
    }
    
    ngrokProcess = spawn(ngrokPath, ['http', String(port), '--log=stdout'], {
      detached: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('ngrok 隧道启动失败'))
      }, 15000)
      
      ngrokProcess?.stdout?.on('data', (data: Buffer) => {
        const output = data.toString()
        if (output.includes('tunnel established') || output.includes('started tunnel')) {
          clearTimeout(timeout)
          resolve()
        }
      })
      
      ngrokProcess?.stderr?.on('data', (data: Buffer) => {
        console.error('ngrok stderr:', data.toString())
      })
      
      ngrokProcess?.on('error', (err: Error) => {
        clearTimeout(timeout)
        reject(err)
      })
    })
    
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    const runningStatus = await checkNgrokRunning()
    if (runningStatus.running && runningStatus.url) {
      return { success: true, url: runningStatus.url, error: null }
    }
    
    return { success: false, url: null, error: 'ngrok 隧道启动失败' }
  } catch (error) {
    return { success: false, url: null, error: `cloudflared 隧道启动失败: ${error}` }
  }
}

export async function startCloudflared(port: number = 3000): Promise<{ success: boolean; url: string | null; error: string | null }> {
  const status = await getTunnelStatus()
  
  if (!status.cloudflared.installed) {
    return { success: false, url: null, error: 'cloudflared 未安装' }
  }
  
  if (status.cloudflared.running) {
    return { success: true, url: status.cloudflared.url, error: null }
  }
  
  const config = getConfig()
  const cloudflaredPath = status.cloudflared.path || 'cloudflared'
  
  console.log('Starting cloudflared with path:', cloudflaredPath)
  
  try {
    let args: string[]
    
    if (config.cloudflared?.tunnelId) {
      args = ['tunnel', 'run', config.cloudflared.tunnelId]
    } else {
      args = ['tunnel', '--url', `http://localhost:${port}`]
    }
    
    console.log('cloudflared args:', args)
    
    let tunnelUrl: string | null = null
    let outputBuffer = ''
    
    cloudflaredProcess = spawn(cloudflaredPath, args, {
      detached: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    
    const parseOutput = (data: Buffer, isStderr: boolean = false) => {
      const output = data.toString()
      outputBuffer += output
      const prefix = isStderr ? 'cloudflared stderr:' : 'cloudflared:'
      console.log(prefix, output)
      
      const urlPatterns = [
        /https:\/\/[a-z0-9-]+\.trycloudflare\.com/g,
        /https:\/\/[a-z0-9-]+-[a-z0-9]+\.trycloudflare\.com/g,
        /Your quick Tunnel is ready![\s\S]*?(https:\/\/[^\s]+)/,
        /https:\/\/[^\s"\']+\.trycloudflare\.com/g,
      ]
      
      for (const pattern of urlPatterns) {
        const matches = output.match(pattern)
        if (matches) {
          for (const match of matches) {
            const urlMatch = match.match(/https:\/\/[^\s"\']+/)
            if (urlMatch) {
              tunnelUrl = urlMatch[0]
              console.log('Found tunnel URL:', tunnelUrl)
              return true
            }
          }
        }
      }
      
      if (output.includes('Connection registered') || 
          output.includes('Your quick Tunnel') ||
          output.includes('Tunnel is ready') ||
          output.includes('registered with protocol')) {
        console.log('Detected tunnel ready signal')
        return true
      }
      
      return false
    }
    
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        console.log('cloudflared timeout reached, checking buffer...')
        console.log('Output buffer:', outputBuffer)
        
        const urlPatterns = [
          /https:\/\/[a-z0-9-]+\.trycloudflare\.com/g,
          /https:\/\/[^\s"\']+\.trycloudflare\.com/g,
        ]
        
        for (const pattern of urlPatterns) {
          const matches = outputBuffer.match(pattern)
          if (matches && matches.length > 0) {
            tunnelUrl = matches[0]
            console.log('Found URL in buffer on timeout:', tunnelUrl)
            resolve()
            return
          }
        }
        
        if (cloudflaredProcess && !cloudflaredProcess.killed) {
          console.log('Process still running, assuming success')
          resolve()
        } else {
      reject(new Error('cloudflared 隧道启动失败'))
        }
      }, 60000)
      
      const checkAndResolve = () => {
        if (tunnelUrl) {
          clearTimeout(timeout)
          resolve()
        }
      }
      
      cloudflaredProcess?.stdout?.on('data', (data: Buffer) => {
        if (parseOutput(data, false)) {
          checkAndResolve()
        }
      })
      
      cloudflaredProcess?.stderr?.on('data', (data: Buffer) => {
        if (parseOutput(data, true)) {
          checkAndResolve()
        }
      })
      
      cloudflaredProcess?.on('error', (err: Error) => {
        console.error('cloudflared process error:', err)
        clearTimeout(timeout)
        reject(err)
      })
      
      cloudflaredProcess?.on('exit', (code: number | null) => {
        console.log('cloudflared process exited with code:', code)
        if (code !== 0 && code !== null) {
          clearTimeout(timeout)
          reject(new Error(`cloudflared exited with code ${code}`))
        }
      })
    })
    
    if (tunnelUrl) {
      return { success: true, url: tunnelUrl, error: null }
    }
    
    await new Promise(resolve => setTimeout(resolve, 5000))
    
    const urlPatterns = [
      /https:\/\/[a-z0-9-]+\.trycloudflare\.com/g,
      /https:\/\/[^\s"\']+\.trycloudflare\.com/g,
    ]
    
    for (const pattern of urlPatterns) {
      const matches = outputBuffer.match(pattern)
      if (matches && matches.length > 0) {
        tunnelUrl = matches[0]
        break
      }
    }
    
    console.log('Final tunnel URL:', tunnelUrl)
    
    return { success: true, url: tunnelUrl, error: null }
  } catch (error) {
    console.error('startCloudflared error:', error)
    return { success: false, url: null, error: `cloudflared 隧道启动失败: ${error}` }
  }
}

export function stopNgrok(): void {
  if (ngrokProcess) {
    ngrokProcess.kill()
    ngrokProcess = null
  }
}

export function stopCloudflared(): void {
  if (cloudflaredProcess) {
    cloudflaredProcess.kill()
    cloudflaredProcess = null
  }
}

export function stopAllTunnels(): void {
  stopNgrok()
  stopCloudflared()
}
