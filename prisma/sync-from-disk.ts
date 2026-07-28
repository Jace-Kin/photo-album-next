import { readdirSync, statSync } from 'fs'
import { join } from 'path'
import Database from 'better-sqlite3'

interface Row {
  filename: string
  order: number | null
}

const PHOTOS_DIR = join(process.cwd(), 'public', 'photos')
const VIDEO_EXT = /\.(mp4|mov)$/i

// 从文件名解析拍摄时间。覆盖两种命名:
//   IMG20251129160416.jpg     -> YYYYMMDDHHMMSS
//   IMG_20260217_160652.jpg   -> YYYYMMDD_HHMMSS
function parseDateFromFilename(filename: string): Date | null {
  const m = filename.match(/(\d{4})(\d{2})(\d{2})[\_]?(\d{2})(\d{2})(\d{2})/)
  if (!m) return null
  const [, y, mo, d, h, mi, s] = m.map(Number) as unknown as [
    string,
    number,
    number,
    number,
    number,
    number,
    number,
    number
  ]
  // 二次确认:正则匹配不一定是真实日期,越界则当作没解析到
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  const dt = new Date(y, mo - 1, d, h, mi, s, 0)
  if (isNaN(dt.getTime())) return null
  return dt
}

function main() {
  const dbPath = join(process.cwd(), 'prisma', 'dev.db')
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  const existing = db.prepare('SELECT filename FROM Photo').all() as { filename: string }[]
  const existingSet = new Set(existing.map((r) => r.filename))

  const files = readdirSync(PHOTOS_DIR).filter((f) => /\.(jpg|jpeg|png|gif|webp|mp4|mov)$/i.test(f))
  files.sort()
  const missing = files.filter((f) => !existingSet.has(f))

  if (missing.length === 0) {
    console.log('No missing photos: disk and DB are in sync.')
    db.close()
    return
  }

  // order 从当前 max+1 开始递增,保持时间顺序
  const maxRow = db.prepare('SELECT MAX("order") AS m FROM Photo').get() as { m: number | null }
  let order = (maxRow.m ?? 0) + 1

  const insertPhoto = db.prepare(
    'INSERT INTO "Photo" (id, filename, path, date, exifDate, description, "order", isCover, type, "createdAt", "updatedAt") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  const nowISO = new Date().toISOString()

  let imported = 0
  const trx = db.transaction(() => {
    for (const f of missing) {
      const id = crypto.randomUUID()
      const parsed = parseDateFromFilename(f)
      const date = parsed ?? statSync(join(PHOTOS_DIR, f)).mtime
      const dateISO = date.toISOString()
      // 文件名能解析出拍摄时间时,exifDate 也填该时间;否则留空
      const exifISO = parsed ? dateISO : null
      insertPhoto.run(
        id,
        f,
        '/photos/' + f,
        dateISO,
        exifISO,
        null, // description 留空,可后续在编辑模式补
        order++,
        0, // isCover
        VIDEO_EXT.test(f) ? 'video' : 'image',
        nowISO,
        nowISO
      )
      imported++
    }
  })
  trx()

  console.log(`Synced ${imported} new photo(s) from disk into DB.`)
  console.log(`  DB rows now: ${existingSet.size + imported}`)
  console.log(`  Disk files : ${files.length}`)
  db.close()
}

main()
