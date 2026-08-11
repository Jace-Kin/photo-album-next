/**
 * 设置/重置管理员密码(交互式一次性脚本)。
 *
 * 用法:
 *   npx tsx scripts/set-admin-password.ts <新密码>
 *
 * 说明:
 *   - 密码用 PBKDF2-SHA256 + 随机 salt + 10万轮 哈希后写 Settings.adminHash(id="default")
 *   - 老格式(裸 SHA-256 无盐)的存量密码会在下次登录成功后自动升级,无需先跑此脚本
 *   - 脚本只改本地 SQLite,不入库不入日志;跑完即可删除此文件
 *
 * 来源:对应 lib/auth.ts 的 initializeAdmin(username, password),
 *      历史上 initializeAdmin 无调用方,故需此脚本手动落盘。
 */
import { initializeAdmin } from '../lib/auth'

async function main() {
  const password = process.argv[2]
  if (!password) {
    console.error('用法: npx tsx scripts/set-admin-password.ts <新密码>')
    console.error('示例: npx tsx scripts/set-admin-password.ts mySecret123')
    process.exit(2)
  }
  if (password.length < 6) {
    console.error('密码至少 6 位')
    process.exit(2)
  }
  await initializeAdmin('admin', password)
  console.log('✓ 管理员账号已设置/更新:用户名 admin,密码已用 PBKDF2 哈希落盘。')
  console.log('  现在可用此密码登录 /api/auth/login。')
  process.exit(0)
}

main().catch((e) => {
  console.error('设置失败:', (e as Error)?.message || e)
  process.exit(1)
})
