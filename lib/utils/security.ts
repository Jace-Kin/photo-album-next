/**
 * Sanitize uploaded filename to prevent path traversal and injection attacks.
 */
export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[\/\\\\:*?\"<>|]/g, '_')
    .replace(/\\.\\.+/g, '')
    .replace(/^\\.+/g, '')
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