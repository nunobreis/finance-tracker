import { describe, it, expect, vi } from 'vitest'
import { createOfflineGate } from '@/lib/pwa/offline-gate'

describe('createOfflineGate', () => {
  it('lets everything through online', () => {
    const explain = vi.fn(), handler = vi.fn(), preventDefault = vi.fn()
    const gate = createOfflineGate(false, () => false, explain)
    gate.run(handler)('a', 1)
    gate.onSubmit({ preventDefault })
    expect(handler).toHaveBeenCalledWith('a', 1)
    expect(gate.blocked()).toBe(false)
    expect(preventDefault).not.toHaveBeenCalled()
    expect(explain).not.toHaveBeenCalled()
  })

  it('stops handlers and submits offline, and says why each time', () => {
    const explain = vi.fn(), handler = vi.fn(), preventDefault = vi.fn()
    const gate = createOfflineGate(true, () => true, explain)
    gate.run(handler)()
    gate.onSubmit({ preventDefault })
    expect(handler).not.toHaveBeenCalled()
    expect(preventDefault).toHaveBeenCalledOnce()
    expect(explain).toHaveBeenCalledTimes(2)
  })

  it('checks when tapped, not when rendered', () => {
    let offline = false
    const handler = vi.fn()
    const tap = createOfflineGate(false, () => offline, () => {}).run(handler)
    offline = true
    tap()
    expect(handler).not.toHaveBeenCalled()
  })
})
