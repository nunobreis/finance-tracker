import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { HapticsProvider } from '@/components/haptics/HapticsProvider'
import { HapticTap } from '@/components/haptics/HapticTap'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
const render = (node: ReactNode) => act(async () => root.render(node))

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  delete (Element.prototype as { getAnimations?: unknown }).getAnimations
})

const sheet = (isOpen: boolean) => (
  <BottomSheet isOpen={isOpen} onClose={() => {}} title="Sheet">
    <p>Body</p>
  </BottomSheet>
)

describe('BottomSheet exit', () => {
  let finish: () => void

  beforeEach(() => {
    const finished = new Promise<void>(resolve => { finish = resolve })
    ;(Element.prototype as { getAnimations?: unknown }).getAnimations = () => [{ finished }]
  })

  const panel = () => container.querySelector('.sheet-panel')

  it('stays on screen, inert, until the animation has finished', async () => {
    await render(sheet(true))
    await render(sheet(false))

    expect(panel()?.hasAttribute('data-closing')).toBe(true)
    expect(panel()?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('[role="dialog"]')).toBeNull()

    await act(async () => finish())
    expect(panel()).toBeNull()
  })

  it('can be reopened before it has finished leaving', async () => {
    await render(sheet(true))
    await render(sheet(false))
    await render(sheet(true))
    await act(async () => finish())

    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
  })

  it('goes at once with reduced motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    await render(sheet(true))
    await render(sheet(false))
    expect(panel()).toBeNull()
  })
})

describe('HapticTap', () => {
  const tap = async (onClick: () => void, enabled: boolean) => {
    await render(
      <HapticsProvider enabled={enabled}>
        <HapticTap>
          <button type="button" onClick={onClick}>Pay</button>
        </HapticTap>
      </HapticsProvider>,
    )
  }
  const overlay = () => container.querySelector<HTMLLabelElement>('label')

  it('on iPhone, a tap on the overlay reaches the button exactly once', async () => {
    vi.stubGlobal('navigator', { userAgent: 'iPhone' })
    const onClick = vi.fn()
    await tap(onClick, true)

    await act(async () => overlay()!.click())
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the setting is off', 'iPhone', false],
    ['not on iPhone', 'Android', true],
  ])('adds nothing when %s', async (_name, userAgent, enabled) => {
    vi.stubGlobal('navigator', { userAgent })
    await tap(vi.fn(), enabled)
    expect(overlay()).toBeNull()
  })
})
