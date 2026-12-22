/**
 * Submitting closes the sheet at once and hands the form to the optimistic store,
 * with client-generated ids.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { AddTransactionDrawer } from '@/app/(app)/transactions/_components/AddTransactionDrawer'
import { UUID_PATTERN } from '@/lib/client-id'
import type { Account } from '@/types/database'

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key.split('.').pop() ?? key,
}))

const createTransaction = vi.fn()
vi.mock('@/components/optimistic/OptimisticProvider', () => ({
  useOptimisticStore: () => ({ createTransaction }),
}))

const accounts = [
  { id: 'acc-1', name: 'Revolut EUR', currency: 'EUR' },
] as Account[]

let root: Root
let container: HTMLDivElement

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.style.overflow = ''
})

describe('AddTransactionDrawer — submit', () => {
  it('closes immediately and passes the form with fresh ids', () => {
    const onOpenChange = vi.fn()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        <AddTransactionDrawer accounts={accounts} categories={[]} isOpen onOpenChange={onOpenChange} hideTrigger />,
      )
    })

    act(() => {
      document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(onOpenChange).toHaveBeenCalledWith(false)
    const formData = createTransaction.mock.calls[0][0] as FormData
    expect(formData.get('id')).toMatch(UUID_PATTERN)
    expect(formData.get('pair_id')).toMatch(UUID_PATTERN)
    expect(formData.get('id')).not.toBe(formData.get('pair_id'))
  })
})
