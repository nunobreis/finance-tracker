import { describe, it, expect, vi, afterEach } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ToastProvider, useToast } from '@/components/ui/Toast'

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = '' })

describe('Toast', () => {
  it('keeps a Retry toast while plain ones expire or overflow', () => {
    vi.useFakeTimers()
    let toast!: ReturnType<typeof useToast>
    function Grab() { toast = useToast(); return null }
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    act(() => root.render(<ToastProvider><Grab /></ToastProvider>))

    act(() => {
      toast.error('keep-me', { retry: () => {} })
      for (const n of [1, 2, 3, 4]) toast.error(`plain-${n}`)
    })
    expect(container.textContent).toContain('keep-me')
    expect(container.textContent).not.toContain('plain-1')
    expect(container.textContent).toContain('plain-4')

    act(() => { vi.advanceTimersByTime(6000) })
    expect(container.textContent).toContain('keep-me')
    expect(container.textContent).not.toContain('plain-4')
    act(() => root.unmount())
  })
})
