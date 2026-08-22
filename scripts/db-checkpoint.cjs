// scripts/db-checkpoint.cjs
// 把 SQLite WAL 日志合并回主 dev.db 并 truncate WAL 文件,让主库始终是一份完整最新的数据。
// 解决:每次写入先进 WAL,主 db mtime 不更新;某些打开方式未正确读出 WAL 时编辑"看似丢"。
// 成功后任何进程(新 dev server / 生产 start / 命令行)打开都从干净的 main 起步,跨打开方式一致。
// 失败时只打印诊断不抛错,避免阻塞启动器。

const path = require('path')
const { createClient } = require('@libsql/client')

;(async () => {
  // 如果 DATABASE_URL 已在 process.env,直接用;否则手动从 .env 读出来(避免依赖 dotenv)。
  let url = process.env.DATABASE_URL
  if (!url) {
    try {
      const fs = require('fs')
      const envFile = path.join(__dirname, '..', '.env')
      if (fs.existsSync(envFile)) {
        for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
          const m = line.match(/^DATABASE_URL=(.+)$/)
          if (m) { url = m[1].trim().replace(/^["']|["']$/g, ''); break }
        }
      }
    } catch {}
  }
  url = url || 'file:./prisma/dev.db'

  // 把相对 file: URL 解析成绝对 dev.db 路径,以 createClient(file:...) 打开
  const rel = url.replace(/^file:/, '').replace(/\\/g, '/')
  const dbAbs = path.resolve(__dirname, '..', rel)
  const fs = require('fs')
  if (!fs.existsSync(dbAbs)) {
    console.log('checkpoint: dev.db not found at ' + dbAbs + ', skip (fresh project)')
    return
  }
  try {
    const c = createClient({ url: 'file:' + dbAbs })
    const r = await c.execute('PRAGMA wal_checkpoint(TRUNCATE)')
    const row = r.rows && r.rows[0]
    console.log('checkpoint: dev.db=' + dbAbs)
    console.log('checkpoint: result=' + JSON.stringify(row))
    await c.close()
  } catch (e) {
    console.log('checkpoint: ERR ' + e.message)
  }
})()