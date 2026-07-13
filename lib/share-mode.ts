export function isReadOnlyMode(): boolean {
  if (typeof window === 'undefined') return false
  
  const urlParams = new URLSearchParams(window.location.search)
  
  // Check share token
  const shareToken = urlParams.get('share_token')
  if (shareToken) {
    // Token present = readonly mode
    return true
  }
  
  if (urlParams.get('readonly') === 'true') {
    return true
  }
  
  const hostname = window.location.hostname
  
  const localPatterns = [
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
    '::1',
  ]
  
  if (localPatterns.includes(hostname)) {
    return false
  }
  
  const privateIpPatterns = [
    /^192\.168\.\d{1,3}\.\d{1,3}$/i,
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/i,
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/i,
  ]
  
  for (const pattern of privateIpPatterns) {
    if (pattern.test(hostname)) {
      return false
    }
  }
  
  return true
}

/**
 * Generate a random share token
 */
export function generateShareToken(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let token = ''
  for (let i = 0; i < 32; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return token
}

/**
 * Validate share token expiry
 */
export function isShareLinkExpired(expiryTimestamp?: number): boolean {
  if (!expiryTimestamp) return false
  return Date.now() > expiryTimestamp
}
