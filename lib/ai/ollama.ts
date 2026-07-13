import { exec, spawn } from 'child_process'
import { promisify } from 'util'
import { platform } from 'os'
import { access } from 'fs/promises'
import { constants } from 'fs'

const execAsync = promisify(exec)

const OLLAMA_HOST = 'http://localhost:11434'
const DEFAULT_MODEL = 'llava:7b'

export interface OllamaStatus {
  installed: boolean
  running: boolean
  modelLoaded: boolean
  model: string
  version?: string
}

export interface AIResponse {
  success: boolean
  content?: string
  error?: string
}

async function checkOllamaInstalled(): Promise<boolean> {
  const os = platform()
  try {
    if (os === 'win32') {
      const { stdout } = await execAsync('where ollama', { timeout: 5000 })
      return stdout.includes('ollama')
    } else {
      const { stdout } = await execAsync('which ollama', { timeout: 5000 })
      return stdout.includes('ollama')
    }
  } catch {
    const defaultPaths = {
      win32: 'C:\\Users\\%USERNAME%\\AppData\\Local\\Programs\\Ollama\\ollama.exe',
      darwin: '/usr/local/bin/ollama',
      linux: '/usr/bin/ollama',
    }
    const path = defaultPaths[os as keyof typeof defaultPaths]
    if (path) {
      try {
        await access(path, constants.X_OK)
        return true
      } catch {
        return false
      }
    }
    return false
  }
}

async function checkOllamaRunning(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_HOST}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    })
    return response.ok
  } catch {
    return false
  }
}

async function checkModelLoaded(modelName: string = DEFAULT_MODEL): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_HOST}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    })
    if (response.ok) {
      const data = await response.json()
      return data.models?.some((m: { name: string }) => m.name.includes(modelName.split(':')[0]))
    }
    return false
  } catch {
    return false
  }
}

export async function getOllamaStatus(): Promise<OllamaStatus> {
  const installed = await checkOllamaInstalled()
  const running = installed ? await checkOllamaRunning() : false
  const modelLoaded = running ? await checkModelLoaded() : false

  return {
    installed,
    running,
    modelLoaded,
    model: DEFAULT_MODEL,
  }
}

export async function startOllama(): Promise<boolean> {
  try {
    const os = platform()
    const command = os === 'win32' ? 'ollama serve' : 'ollama serve'
    
    spawn(command, [], {
      detached: true,
      shell: true,
      stdio: 'ignore',
    })
    
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    for (let i = 0; i < 10; i++) {
      if (await checkOllamaRunning()) {
        return true
      }
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
    
    return false
  } catch (error) {
    console.error('Failed to start Ollama:', error)
    return false
  }
}

export async function pullModel(modelName: string = DEFAULT_MODEL): Promise<boolean> {
  try {
    const { stdout, stderr } = await execAsync(`ollama pull ${modelName}`, {
      timeout: 600000,
    })
    return !stderr.includes('error')
  } catch (error) {
    console.error('Failed to pull model:', error)
    return false
  }
}

export async function analyzeImage(
  imageBase64: string,
  prompt: string
): Promise<AIResponse> {
  try {
    const status = await getOllamaStatus()
    
    if (!status.installed) {
      return {
        success: false,
        error: 'Ollama 月畨瑁呫€傝鍏堝畨瑁?Ollama銆,'
      }
    }
    
    if (!status.running) {
      const started = await startOllama()
      if (!started) {
        return {
          success: false,
          error: '日犳硶鍚姩 Ollama 月嶅姟銆,'
        }
      }
    }
    
    if (!status.modelLoaded) {
      const pulled = await pullModel()
      if (!pulled) {
        return {
          success: false,
          error: '日犳硶涓嬭浇 AI 妯″瀷銆,'
        }
      }
    }
    
    const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        prompt: prompt,
        images: [imageBase64.replace(/^data:image\/\w+;base64,/, '')],
        stream: false,
      }),
      signal: AbortSignal.timeout(120000),
    })
    
    if (!response.ok) {
      return {
        success: false,
        error: `AI 月嶅姟璇锋眰失败: ${response.status}`,
      }
    }
    
    const data = await response.json()
    
    return {
      success: true,
      content: data.response?.trim() || '',
    }
  } catch (error) {
    console.error('AI analysis error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'AI 分析失败',
    }
  }
}

export async function generateDescription(imageBase64: string): Promise<AIResponse> {
  const prompt = `请用中文简要描述这张照片的内容銆傛弿杩板簲璇ョ畝娲佹槑浜嗭紝閫傚悎浣滀负鐓х墖鏍囬鎴栨弿杩般€傚彧杈撳嚭鎻忚堪鍐呭锛屼笉瑕佽緭鍑哄叾浠栧唴瀹广€俙
  return analyzeImage(imageBase64, prompt)
}

export async function generateTags(imageBase64: string): Promise<AIResponse> {
  const prompt = `璇峰垎鏋愯繖寮犵収鐗囷紝缁欏嚭5-10涓浉鍏崇殑涓枃标签銆傛爣绛惧簲璇ユ弿杩扮収鐗囩殑涓婚銆佸満鏅€佷汉鐗┿€佹儏鎰熺瓑銆傚彧杈撳嚭标签锛岀敤閫楀彿鍒嗛殧锛屼笉瑕佽緭鍑哄叾浠栧唴瀹广€備緥濡傦細宝宝,绗戝,鎴峰,闃冲厜,蹇箰`
  return analyzeImage(imageBase64, prompt)
}
