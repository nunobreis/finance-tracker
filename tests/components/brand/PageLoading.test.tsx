import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/image', () => ({ default: () => null }))

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.resetModules() // `booted` is module state: each test is a fresh page load
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const load = () => import('@/components/brand/PageLoading')
const fallback = <div data-testid="skeleton">skeleton</div>
const skeleton = () => container.querySelector('[data-testid="skeleton"]')
const splash = () => container.querySelector('.bg-linear-to-b')

describe('PageLoading', () => {
  it('shows the brand splash on a cold start, not the skeleton', async () => {
    const { PageLoading } = await load()
    act(() => root.render(<PageLoading fallback={fallback} />))
    expect(splash()).not.toBeNull()
    expect(skeleton()).toBeNull()
  })

  it('shows the route skeleton, with a loading announcement, once the shell has booted', async () => {
    const { PageLoading, BootMarker } = await load()
    act(() => root.render(<BootMarker />))
    act(() => root.render(<PageLoading fallback={fallback} />))
    expect(skeleton()).not.toBeNull()
    expect(splash()).toBeNull()
    expect(container.querySelector('[role="status"] .sr-only')?.textContent).toBe('loading')
    expect(container.querySelector('.animate-spin')).toBeNull()
  })

  it('keeps the splash up if the shell boots while it is showing', async () => {
    const { PageLoading, BootMarker } = await load()
    act(() => root.render(<PageLoading fallback={fallback} />))
    act(() => root.render(<><BootMarker /><PageLoading fallback={fallback} /></>))
    expect(skeleton()).toBeNull()
  })

  it('falls back to the spinner when a route gives no skeleton', async () => {
    const { PageLoading, BootMarker } = await load()
    act(() => root.render(<BootMarker />))
    act(() => root.render(<PageLoading />))
    expect(container.querySelector('.animate-spin')).not.toBeNull()
  })
})
