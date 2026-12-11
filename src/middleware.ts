import { NextResponse, type NextRequest } from 'next/server';
import { shouldRedirectTo404 } from '@/lib/url-guard.mjs';

export function middleware(request: NextRequest) {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD') {
    const rawPathAndQuery = `${request.nextUrl.pathname || '/'}${request.nextUrl.search || ''}`;
    // Also inspect raw URL path+query when runtime preserves unnormalized slashes
    let rawUrlTail = rawPathAndQuery;
    try {
      const idx = request.url.indexOf('://');
      if (idx !== -1) {
        const pathStart = request.url.indexOf('/', idx + 3);
        if (pathStart !== -1) {
          rawUrlTail = request.url.slice(pathStart);
        }
      }
    } catch {
      rawUrlTail = rawPathAndQuery;
    }

    if (shouldRedirectTo404(rawUrlTail) || shouldRedirectTo404(rawPathAndQuery)) {
      const target = new URL('/404/', request.url);
      return NextResponse.redirect(target, 302);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-current-pathname', request.nextUrl.pathname || '/');
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|assets|favicon.ico).*)'],
};
