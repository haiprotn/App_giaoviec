import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(req: NextRequest) {
  const token = req.cookies.get('access_token')?.value
  const { pathname } = req.nextUrl

  if (pathname === '/login') {
    if (token) return NextResponse.redirect(new URL('/dashboard', req.url))
    return NextResponse.next()
  }

  if (!token) {
    return NextResponse.redirect(new URL('/login', req.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*', '/today/:path*', '/schedule/:path*', '/attendance/:path*',
    '/projects/:path*', '/tasks/:path*', '/workers/:path*',
    '/customers/:path*', '/project-categories/:path*',
    '/materials/:path*', '/costs/:path*', '/invoices/:path*',
    '/reports/:path*', '/users/:path*', '/login',
  ],
}
