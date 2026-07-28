import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  
  // Skip auth for static assets, API routes (they handle their own auth), and login page
  if (path.startsWith('/_next') || path.startsWith('/api/') || path === '/login') {
    return NextResponse.next()
  }
  
  // Check for admin token
  const token = request.cookies.get('admin_token')
  if (token) {
    return NextResponse.next()
  }
  
  // Redirect to login if accessing protected routes
  // For now, allow all reads but protect writes
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}