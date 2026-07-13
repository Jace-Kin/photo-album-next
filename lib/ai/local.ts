import { pipeline, env } from '@xenova/transformers'

env.allowLocalModels = false
env.useBrowserCache = true

let imageToTextPipeline: Awaited<ReturnType<typeof pipeline>> | null = null
let isLoading = false
let loadProgress = 0

export interface AILocalStatus {
  available: boolean
  loading: boolean
  progress: number
  error?: string
}

export async function getAILocalStatus(): Promise<AILocalStatus> {
  if (imageToTextPipeline) {
    return { available: true, loading: false, progress: 100 }
  }
  if (isLoading) {
    return { available: false, loading: true, progress: loadProgress }
  }
  return { available: false, loading: false, progress: 0 }
}

async function loadImageToTextModel(): Promise<boolean> {
  if (imageToTextPipeline) return true
  if (isLoading) return false
  
  isLoading = true
  loadProgress = 0
  
  try {
    imageToTextPipeline = await pipeline(
      'image-to-text',
      'Xenova/vit-gpt2-image-captioning',
      {
        progress_callback: (progress: { status: string; progress?: number }) => {
          if (progress.progress) {
            loadProgress = Math.round(progress.progress)
          }
        },
      }
    )
    
    loadProgress = 100
    isLoading = false
    return true
  } catch (error) {
    console.error('Failed to load image-to-text model:', error)
    isLoading = false
    loadProgress = 0
    return false
  }
}

export async function analyzeImageLocal(
  imageBase64: string
): Promise<{ success: boolean; content?: string; error?: string }> {
  try {
    const loaded = await loadImageToTextModel()
    if (!loaded || !imageToTextPipeline) {
      return { success: false, error: 'AI 妯″瀷加载失败' }
    }
    
    const result = await (imageToTextPipeline as (image: string) => Promise<{ generated_text: string }[]>)(imageBase64)
    
    if (result && Array.isArray(result) && result[0]?.generated_text) {
      return { success: true, content: result[0].generated_text }
    }
    
    return { success: false, error: 'AI 分析失败' }
  } catch (error) {
    console.error('AI analysis error:', error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'AI 分析失败' 
    }
  }
}

export async function generateDescriptionLocal(imageBase64: string): Promise<{ success: boolean; content?: string; error?: string }> {
  const result = await analyzeImageLocal(imageBase64)
  
  if (result.success && result.content) {
    const description = result.content
      .replace(/^[a-z]/, (c: string) => c.toUpperCase())
      .trim()
    
    return { success: true, content: description }
  }
  
  return result
}

export async function generateTagsLocal(imageBase64: string): Promise<{ success: boolean; content?: string; error?: string }> {
  const result = await analyzeImageLocal(imageBase64)
  
  if (result.success && result.content) {
    const words = result.content
      .toLowerCase()
      .split(/\s+/)
      .filter((w: string) => w.length > 2)
      .slice(0, 5)
    
    const tagMap: Record<string, string> = {
      'baby': '宝宝',
      'child': '孩子',
      'girl': '女孩',
      'boy': '男孩',
      'woman': '女士',
      'man': '男士',
      'family': '家庭',
      'outdoor': '户外',
      'indoor': '室内',
      'nature': '自然',
      'smile': '笑容',
      'happy': '快乐',
      'play': '玩耍',
      'sitting': '坐着',
      'standing': '站着',
      'walking': '走路',
      'running': '跑步',
      'eating': '吃东西',
      'sleeping': '睡觉',
      'toy': '玩具',
      'pet': '宠物',
      'dog': '狗',
      'cat': '猫',
      'flower': '花',
      'tree': '树',
      'water': '水',
      'beach': '海滩',
      'mountain': '山',
      'city': '城市',
      'home': '家',
      'room': '房间',
      'kitchen': '厨房',
      'bedroom': '卧室',
      'garden': '花园',
      'park': '公园',
      'party': '聚会',
      'birthday': '生日',
      'celebration': '庆祝',
      'holiday': '节日',
      'summer': '夏天',
      'winter': '冬天',
      'spring': '春天',
      'autumn': '秋天',
    }
    
    const tags = words
      .map((w: string) => tagMap[w] || w)
      .filter((t: string, i: number, arr: string[]) => arr.indexOf(t) === i)
      .slice(0, 5)
    
    return { success: true, content: tags.join(',') }
  }
  
  return result
}

export { loadImageToTextModel }
