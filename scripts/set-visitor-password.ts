/**
 * 设置/重置访问者密码(交互式一次性脚本)。
 *
 * 用法:
 *   npx tsx scripts/set-visitor-password.ts <新密码>
 *
 * 说明:
 *   - 访问者账号权限低于管理员:可登录浏览,但写操作 / 敏感只读(tunnel)一律 403。
 *   - 密码用 PBKDF2-SHA256 + 随机 salt + 10万轮 哈希后写 Settings.visitorHash(id="default")
 *   - 用户名默认 visitor,可在 Settings.visitorUsername 配置。
 *   - 脚本只改本地 SQLite,不入库不入日志;跑完即可删除此文件。
 */
import { initializeVisitor } from '../lib/auth'

async function main() {
  const password = process.argv[2]
  if (!password) {
    console.error('用法: npx tsx scripts/set-visitor-password.ts <新密码>')
    console.error('示例: npx tsx scripts/set-visitor-password.ts mySecret123')
    process.exit(2)
  }
  if (password.length < 6) {
    console.error('密码至少 6 位')
    process.exit(2)
  }
  await initializeVisitor('visitor', password)
  console.log('✓ 访问者账号已设置/更新:用户名 visitor,密码已用 PBKDF2 哈希落盘。')
  console.log('  访问者用此账号登录后可浏览,但写操作 / 敏感只读会被拒(403)。')
  process.exit(0)
}

main().catch((e) => {
  console.error('设置失败:', (e as Error)?.message || e)
  process.exit(1)
})
