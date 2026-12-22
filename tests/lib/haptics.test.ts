import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectHapticPlatform, haptic, setHapticsEnabled } from '@/lib/haptics'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36'

describe('detectHapticPlatform', () => {
  const vibrate = () => true
  it.each([
    ['iPhone', { userAgent: IPHONE, maxTouchPoints: 5 }, 'ios'],
    ['iPad posing as a Mac', { userAgent: IPAD, maxTouchPoints: 5 }, 'ios'],
    ['a Mac', { userAgent: IPAD, maxTouchPoints: 0 }, 'none'],
    ['Android', { userAgent: ANDROID, maxTouchPoints: 5, vibrate }, 'vibrate'],
    ['a browser without vibration', { userAgent: ANDROID }, 'none'],
  ])('%s', (_name, nav, expected) => {
    expect(detectHapticPlatform(nav)).toBe(expected)
  })

  it('is none on the server', () => {
    expect(detectHapticPlatform(undefined)).toBe('none')
  })
})

describe('haptic', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    setHapticsEnabled(true)
  })

  function android() {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { userAgent: ANDROID, vibrate })
    return vibrate
  }

  it('vibrates with a pattern per kind', () => {
    const vibrate = android()
    haptic('tap')
    haptic('success')
    expect(vibrate.mock.calls).toEqual([[10], [[10, 40, 10]]])
  })

  it('does nothing when the setting is off', () => {
    const vibrate = android()
    setHapticsEnabled(false)
    haptic('tap')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('leaves iPhone to the tap overlay', () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { userAgent: IPHONE, vibrate })
    haptic('tap')
    expect(vibrate).not.toHaveBeenCalled()
  })
})
