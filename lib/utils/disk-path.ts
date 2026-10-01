import path from 'path'

// web 路径(如 /photos/%E5%BE%AE%E4%BF%A1.jpg) → 磁盘绝对路径 的唯一入口。
//
// 为什么需要:上传路由与同步器按约定用 encodeURI(filename) 存库(URL 安全,
// 浏览器请求时静态服务器会解码命中磁盘原名)。凡是把 web 路径还原成磁盘
// 路径的地方必须 decodeURIComponent,否则:
//   - 中文名照片在备份时被 existsSync 判为"文件缺失"而永远漏拍;
//   - 恢复时在磁盘写出 %E5%BE%AE 字面名文件,与同步器认的原始名对不上。
//
// 防路径穿越:decode 之后重新校验,解析结果必须仍在 public/ 内。

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public')

/** 解码 web 路径的百分号编码;非法编码原样返回(后续目录守卫会拦住)。 */
function safeDecode(p: string): string {
  try {
    return decodeURIComponent(p)
  } catch {
    return p
  }
}

/**
 * web 路径 → public 下的磁盘绝对路径。
 * 非法/越界路径返回 null(调用方按"文件不可用"处理,不抛错)。
 */
export function webPathToDiskPath(webPath: string | null | undefined): string | null {
  if (!webPath) return null
  let rel = webPath
  try { rel = decodeURIComponent(webPath) } catch { /* 非法编码按原样,交给守卫 */ }
  rel = rel.replace(/^\/+/, '')
  if (rel.includes('\0')) return null
  const abs = path.resolve(PUBLIC_ROOT, rel)
  if (abs !== PUBLIC_ROOT && !abs.startsWith(PUBLIC_ROOT + path.sep)) return null
  return abs
}

/** web 路径 → 磁盘文件名(用于 ZIP 条目命名,保证落盘即原始名)。 */
export function webPathToDiskName(webPath: string): string {
  const rel = webPath.replace(/^\/+/, '')
  return safeDecode(path.basename(rel))
}