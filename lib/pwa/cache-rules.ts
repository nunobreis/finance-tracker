/*
 * What the service worker may keep. Shared by the worker (app/sw.ts) and the page.
 *
 * Only full HTML pages are cached. React Server Component payloads are not: the same
 * URL returns different bytes depending on the page you came from, so one cached by
 * URL can be wrong for the next page that asks for it.
 */

export const PAGE_CACHE = 'norte-pages'
export const ASSET_CACHE = 'norte-assets'
export const OFFLINE_CACHE = 'norte-offline'

export const CACHED_AT_HEADER = 'x-norte-cached-at'
export const BUILD_HEADER = 'x-norte-build'

export const NETWORK_TIMEOUT_SECONDS = 3
export const MAX_PAGES = 30
export const MAX_PAGE_AGE_SECONDS = 7 * 24 * 60 * 60
export const WARM_INTERVAL_MS = 5 * 60 * 1000

/** Paths that are never stored: they redirect, handle sign-in, or hold no page. */
const NEVER_CACHED = ['/login', '/auth', '/api', '/offline']

export function isCacheablePath(pathname: string): boolean {
  if (pathname === '/') return false
  return !NEVER_CACHED.some(path => pathname === path || pathname.startsWith(`${path}/`))
}

type ResponseFacts = Pick<Response, 'status' | 'type' | 'redirected' | 'headers'>

/** A plain 200 HTML response from this site, for a page that may be stored. */
export function isCacheableResponse(url: URL, origin: string, response: ResponseFacts): boolean {
  return (
    url.origin === origin &&
    isCacheablePath(url.pathname) &&
    response.status === 200 &&
    response.type === 'basic' &&
    !response.redirected &&
    (response.headers.get('content-type') ?? '').startsWith('text/html')
  )
}

/**
 * A page streams with status 200 before its data loads, so a cut-off stream or a
 * redirect decided halfway only shows in the HTML itself.
 */
export function isCompletePage(html: string): boolean {
  return html.trimEnd().endsWith('</html>') && !html.includes('id="__next-page-redirect"')
}

/** The full URL, query string included, without the #fragment. */
export function pageKey(href: string): string {
  const url = new URL(href)
  url.hash = ''
  return url.href
}

/** Has it been long enough since the last copy (or attempt) to fetch this page again? */
export function isWarmDue(last: Date | null, now: Date): boolean {
  return last === null || now.getTime() - last.getTime() >= WARM_INTERVAL_MS
}
