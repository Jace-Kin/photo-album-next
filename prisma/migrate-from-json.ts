import { readFileSync } from 'fs'
import { join } from 'path'
import Database from 'better-sqlite3'

interface RawPhoto {
  filename: string
  path: string
  date: string
  exifDate?: string
  description?: string
  order: number
  isCover?: boolean
  tags?: Array<{ id?: string; name: string }>
  type?: string
}

function main() {
  const dbPath = join(process.cwd(), 'prisma', 'dev.db')
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')

  const trx = db.transaction(function () {
    db.prepare('PRAGMA foreign_keys = ON').run()

    const raw = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'photos.json'), 'utf-8')) as RawPhoto[]
    console.log('Found ' + raw.length + ' photos in JSON')

    const now = db.prepare("SELECT datetime('now') as now").get() as { now: string }

    const insertPhoto = db.prepare(
      'INSERT INTO "Photo" (id, filename, path, date, exifDate, description, "order", isCover, type, "createdAt", "updatedAt") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    const upsertTag = db.prepare(
      'INSERT OR IGNORE INTO "Tag" (id, name) VALUES (?, ?)'
    )
    const getTagId = db.prepare('SELECT id FROM "Tag" WHERE name = ?').pluck()
    const insertPhotoTag = db.prepare(
      'INSERT OR IGNORE INTO "PhotoTag" (photoId, tagId) VALUES (?, ?)'
    )

    let imported = 0
    let skipped = 0
    const seenFiles = new Set<string>()

    for (const p of raw) {
      if (seenFiles.has(p.filename)) {
        skipped++
        continue
      }
      seenFiles.add(p.filename)

      const photoId = crypto.randomUUID()
      const dateStr = new Date(p.date).toISOString()
      const exifStr = p.exifDate ? new Date(p.exifDate).toISOString() : null
      const descStr = p.description || null
      const pathStr = p.path.replace('./photos/', '/photos/')

      insertPhoto.run(
        photoId,
        p.filename,
        pathStr,
        dateStr,
        exifStr,
        descStr,
        p.order,
        p.isCover ? 1 : 0,
        p.type || 'image',
        now.now,
        now.now
      )

      const tagNames = (p.tags || [])
        .filter(function (t) { return t && typeof t === 'object' && 'name' in t && (t as any).name })
        .map(function (t) { return (t as any).name })
        .filter(function (v, i, a) { return a.indexOf(v) === i })

      for (const tagName of tagNames) {
        upsertTag.run(crypto.randomUUID(), tagName)
        const tagId = getTagId.get(tagName) as string
        insertPhotoTag.run(photoId, tagId)
      }

      imported++
      if (imported % 30 === 0) {
        console.log('Imported ' + imported + '/' + raw.length)
      }
    }

    console.log('Done: ' + imported + ' imported, ' + skipped + ' skipped')
  })

  trx()
  db.close()
}

main()