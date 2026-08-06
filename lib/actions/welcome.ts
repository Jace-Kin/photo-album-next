'use server'

import { prisma, checkpointDb } from '@/lib/db'
import { revalidateGallery } from './revalidation'
import { requireAdminOrThrow } from '@/lib/auth-guard'

// 保存影集浏览页顶部欢迎语:整体替换 settings.welcomeMessage
// 返回保存后的文本,供客户端直接更新本地状态(与轮播保存保持一致)
export async function saveWelcomeMessage(
  welcomeMessage: string
): Promise<{ success: boolean; welcomeMessage?: string; error?: string }> {
  try {
    await requireAdminOrThrow('saveWelcomeMessage')

    const trimmed = welcomeMessage ?? ''
    const settings = await prisma.settings.upsert({
      where: { id: 'default' },
      update: { welcomeMessage: trimmed },
      create: { id: 'default', welcomeMessage: trimmed },
    })

    await revalidateGallery()
    await checkpointDb()

    return { success: true, welcomeMessage: settings.welcomeMessage ?? '' }
  } catch (error) {
    console.error('Error saving welcome message:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save welcome message',
    }
  }
}
