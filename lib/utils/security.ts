/**
 * Sanitize uploaded filename to prevent path traversal and injection attacks.
 */
export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/\.\.[\/\\]/g, '_')        // 路径穿越段 ../ ..\ 折叠为单 _（与下行配合产出 ___etc_passwd）
    .replace(/[\/\\:*?"<>|]+/g, '_')       // 连续危险符折叠为单 _
    .replace(/\.{2,}/g, '_')              // 残留多点折叠为单 _
    .replace(/^\.+/, '')                  // 去除前导隐藏点（.bashrc 类）
    .slice(0, 255)
}

/**
 * Validate file extension against allowed list.
 */
export function isAllowedExtension(
  filename: string,
  allowed: string[]
): boolean {
  const ext = filename.split('.').pop()?.toLowerCase() || ''
  return allowed.includes(ext)
}

/**
 * Validate file size.
 */
export function isWithinSizeLimit(size: number, maxSize: number): boolean {
  return size > 0 && size <= maxSize
}