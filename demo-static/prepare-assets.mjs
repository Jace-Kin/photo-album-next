#!/usr/bin/env node
/**
 * 为 GitHub Pages 静态 demo 准备 public 资源。
 *
 * 只复制 demo 专属素材与站点静态文件；绝不复制 public/photos、prisma/dev.db
 * 或真实 photos.json。输出目录 demo-static/public 是生成物，已在 .gitignore。
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..')
const out = path.join(here, 'public')

await fs.rm(out, { recursive: true, force: true })
await fs.mkdir(out, { recursive: true })

async function copy(src, dest) {
  await fs.mkdir(path.dirname(dest), { recursive: true })
  await fs.cp(src, dest, { recursive: true })
}

const copies = [
  [path.join(repo, 'public', 'demo'), path.join(out, 'demo')],
  [path.join(repo, 'public', 'data', 'photos.demo.json'), path.join(out, 'data', 'photos.demo.json')],
  [path.join(repo, 'public', 'svg'), path.join(out, 'svg')],
  [path.join(repo, 'public', 'listen1'), path.join(out, 'listen1')],
  [path.join(repo, 'public', 'manifest.json'), path.join(out, 'manifest.json')],
  [path.join(repo, 'public', 'robots.txt'), path.join(out, 'robots.txt')],
  [path.join(repo, 'app', 'icon.svg'), path.join(out, 'icon.svg')],
]

let count = 0
for (const [src, dest] of copies) {
  try {
    await copy(src, dest)
    count++
  } catch (error) {
    console.warn(`[demo-assets] skip ${path.relative(repo, src)}: ${error.message}`)
  }
}

const photos = await fs.readdir(path.join(out, 'demo', 'photos')).catch(() => [])
console.log(`[demo-assets] copied ${count} entries; demo photos ${photos.filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).length}`)
console.log(`[demo-assets] output: ${out}`)
