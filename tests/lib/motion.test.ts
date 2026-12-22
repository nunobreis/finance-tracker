import { afterEach, describe, expect, it, vi } from 'vitest'
import { canAnimateExit, countStep, exitDelay, prefersReducedMotion } from '@/lib/motion'

describe('countStep', () => {
  it('starts at the old value and lands exactly on the new one', () => {
    expect(countStep(100, 200, 0)).toBe(100)
    expect(countStep(100, 200, 1)).toBe(200)
    expect(countStep(100, 200, 1.4)).toBe(200)
  })

  it('counts down too, moving faster at the start', () => {
    const half = countStep(200, 100, 0.5)
    expect(half).toBeGreaterThan(100)
    expect(half).toBeLessThan(150)
  })
})

describe('reduced motion', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('skips exit animations and their delay', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(prefersReducedMotion()).toBe(true)
    expect(canAnimateExit()).toBe(false)
    await expect(exitDelay()).resolves.toBeUndefined()
  })
})
