import { describe, it, expect } from 'vitest'
import { formatCachedAt, parseCachedAt } from '@/lib/pwa/cached-at'

describe('parseCachedAt', () => {
  it('reads the stamp the worker writes', () => {
    const now = new Date()
    expect(parseCachedAt(now.toISOString())).toEqual(now)
  })
  it.each([null, undefined, '', 'yesterday', '2026-13-45T99:00:00Z'])('treats %j as missing', value =>
    expect(parseCachedAt(value)).toBeNull())
})

describe('formatCachedAt', () => {
  const now = new Date(2026, 11, 22, 18, 0)
  it('shows only the time for today', () => {
    expect(formatCachedAt(new Date(2026, 11, 22, 14, 32), now, 'en')).toBe('14:32')
    expect(formatCachedAt(new Date(2026, 11, 22, 0, 5), now, 'pt-PT')).toBe('00:05')
  })
  it('adds the day for older data', () => {
    expect(formatCachedAt(new Date(2026, 11, 21, 14, 32), now, 'en')).toBe('21 Dec, 14:32')
    expect(formatCachedAt(new Date(2026, 11, 21, 14, 32), now, 'pt-PT')).toMatch(/21.*14:32/)
  })
})
