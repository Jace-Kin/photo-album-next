import { NextRequest, NextResponse } from 'next/server'
import { writeFile, existsSync, mkdirSync } from 'fs'
import path from 'path'
import { promisify } from 'util'
import { prisma } from '@/lib/db'
import { revalidateGallery } from '@/lib/actions/revalidation'
import { isAuthenticated } from '@/lib/auth'
import {
  compressImageBuffer,
  sanitizeFilename,
  getFileExtension,
  isImageFile,
  isAllowedExtension,
  MAX_UPLOAD_SIZE,
  ALLOWED_EXTENSIONS,
} from '@/lib/utils/imageCompression'
const PHOTOS_DIR = path.join(process.cwd(), 'public', 'photos')

export const dynamic = 'force-dynamic'
export const maxDuration = 60

async function getImageMetadata(filePath: string): Promise<{ date?: string; width?: number; height?: number }> {
  try {
    const sharpModule = await import('sharp')
    const sharp = sharpModule.default
    const metadata = await sharp(filePath).metadata()
    let date: string | undefined
    if (metadata.exif) {
      const exifString = metadata.exif.toString('utf8')
      const match = exifString.match(/DateTimeOriginal[^\\x00]*?(\\d{4}:\\d{2}:\\d{2})/)
      if (match?.[1]) {
        const [year, month, day] = match[1].split(':')
        date = `${year}-${month}-${day}`
      }
    }
    return { date, width: metadata.width, height: metadata.height }
  } catch {
    return {}
  }
}

export async function POST(request: NextRequest) {
  try {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: '???,????' }, { status: 401 })
  }
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const description = formData.get('description') as string | null
    const tags = formData.get('tags') as string | null
    const customDate = formData.get('date') as string | null

    if (!file) {
      return NextResponse.json({ error: '没有找到上传文件' }, { status: 400 })
    }

    // Security: Size limit
    if (file.size > MAX_UPLOAD_SIZE) {
      return NextResponse.json({ error: `文件大小超过限制（最大${MAX_UPLOAD_SIZE / 1024 / 1024}MB）` }, { status: 413 })
    }

    // Security: Extension whitelist
    const ext = getFileExtension(file.name)
    if (!ext || !isAllowedExtension(file.name)) {
      return NextResponse.json({ error: '不支持的文件格式。支持的格式: ' + [...ALLOWED_EXTENSIONS].join(', ') }, { status: 400 })
    }

    // Security: Sanitize filename
    const sanitizedName = sanitizeFilename(file.name)

    if (!existsSync(PHOTOS_DIR)) {
      mkdirSync(PHOTOS_DIR, { recursive: true })
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    
    // Use shared compression utility
    const { buffer: finalBuffer, width, height } = await compressImageBuffer(buffer, sanitizedName)
    const filePath = path.join(PHOTOS_DIR, sanitizedName)
    await promisify(writeFile)(filePath, finalBuffer)

    const fileType = isImageFile(ext) ? 'image' : 'video'
    let exifDate: string | undefined

    if (fileType === 'image') {
      const metadata = await getImageMetadata(filePath)
      exifDate = metadata.date
    }

    const photoDate = customDate || exifDate || new Date().toISOString().split('T')[0]
    const tagList = tags ? tags.split(',').map((t: string) => t.trim()).filter(Boolean).map((t: string) => ({ name: t })) : []

    const photo = await prisma.photo.create({
      data: {
        id: crypto.randomUUID(),
        filename: sanitizedName,
        path: '/photos/' + sanitizedName,
        date: new Date(photoDate),
        description: description || null,
        tags: {
          create: tagList.map((t: { name: string }) => ({
            tag: { connectOrCreate: { where: { name: t.name }, create: { id: crypto.randomUUID(), name: t.name } } },
          })),
        },
        type: fileType,
      },
      include: { tags: { include: { tag: true } } },
    })

    await revalidateGallery()

    return NextResponse.json({ success: true, photo })
  } catch (error) {
    console.error('上传文件时出错', error)
    return NextResponse.json({ error: '上传文件时发生错误' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: '???,????' }, { status: 401 })
  }
    const body = await request.json()
    const { photos } = body

    if (!Array.isArray(photos)) {
      return NextResponse.json({ error: 'Invalid data: photos must be an array' }, { status: 400 })
    }

    await revalidateGallery()
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Failed to save photos' }, { status: 500 })
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  })
}
