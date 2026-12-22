import { describe, it, expect } from 'vitest'
import {
  WARM_INTERVAL_MS,
  isCacheablePath,
  isCacheableResponse,
  isCompletePage,
  isWarmDue,
  pageKey,
} from '@/lib/pwa/cache-rules'

const ORIGIN = 'https://norte.test'

function response(overrides: { status?: number; type?: ResponseType; redirected?: boolean; contentType?: string } = {}) {
  const { status = 200, type = 'basic', redirected = false, contentType = 'text/html; charset=utf-8' } = overrides
  return { status, type, redirected, headers: new Headers({ 'content-type': contentType }) }
}
const allows = (path: string, overrides?: Parameters<typeof response>[0]) =>
  isCacheableResponse(new URL(path, ORIGIN), ORIGIN, response(overrides))

describe('isCacheablePath', () => {
  it.each(['/dashboard', '/transactions', '/transactions/import', '/accounts', '/account', '/authors'])(
    'allows %s', path => expect(isCacheablePath(path)).toBe(true))
  it.each(['/', '/login', '/login/x', '/auth', '/auth/callback', '/api/x', '/offline'])(
    'refuses %s', path => expect(isCacheablePath(path)).toBe(false))
})

describe('isCacheableResponse', () => {
  it('allows a plain 200 HTML page', () => expect(allows('/dashboard?asOf=2026-12-01')).toBe(true))
  it.each([
    ['an RSC payload', { contentType: 'text/x-component' }],
    ['JSON', { contentType: 'application/json' }],
    ['an unfollowed redirect', { status: 0, type: 'opaqueredirect' as const }],
    ['a followed redirect', { redirected: true }],
    ['a 307', { status: 307 }],
    ['a 404', { status: 404 }],
    ['a 500', { status: 500 }],
    ['a 206', { status: 206 }],
  ])('refuses %s', (_, overrides) => expect(allows('/dashboard', overrides)).toBe(false))
  it('refuses sign-in pages and other sites', () => {
    expect(allows('/login')).toBe(false)
    expect(isCacheableResponse(new URL('https://other.test/dashboard'), ORIGIN, response())).toBe(false)
  })
})

describe('isCompletePage', () => {
  it('allows a whole page', () => expect(isCompletePage('<html><body></body></html>\n')).toBe(true))
  it('refuses a stream that was cut off', () => expect(isCompletePage('<html><body>')).toBe(false))
  it('refuses a redirect decided after streaming began', () =>
    expect(isCompletePage('<html><meta id="__next-page-redirect" http-equiv="refresh"></html>')).toBe(false))
})

describe('pageKey', () => {
  it('keeps the query string and drops the fragment', () =>
    expect(pageKey(`${ORIGIN}/transactions?account=a1&q=lidl#top`)).toBe(`${ORIGIN}/transactions?account=a1&q=lidl`))
})

describe('isWarmDue', () => {
  const now = new Date('2026-12-22T12:00:00Z')
  const ago = (ms: number) => new Date(now.getTime() - ms)
  it('is due the first time, then once every 5 minutes', () => {
    expect(isWarmDue(null, now)).toBe(true)
    expect(isWarmDue(ago(WARM_INTERVAL_MS - 1), now)).toBe(false)
    expect(isWarmDue(ago(WARM_INTERVAL_MS), now)).toBe(true)
  })
})
