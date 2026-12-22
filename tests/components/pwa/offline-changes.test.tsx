/** Offline, a tap changes nothing on screen, sends nothing, and says why. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React, { act, useEffect, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ToastProvider } from '@/components/ui/Toast'
import { ConnectivityProvider } from '@/components/pwa/ConnectivityProvider'
import { OptimisticProvider, useOptimisticStore } from '@/components/optimistic/OptimisticProvider'
import { TransactionTable } from '@/app/(app)/transactions/_components/TransactionTable'
import { INITIAL, setConnectivity } from '@/lib/pwa/connectivity-store'
import type { Account, Category, Transaction } from '@/types/database'

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

const translate = (key: string) => key
vi.mock('next-intl', () => ({ useTranslations: () => translate, useLocale: () => 'en' }))
const router = { refresh: vi.fn() }
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/transactions',
  useSearchParams: () => new URLSearchParams(),
}))
const actions = vi.hoisted(() => ({ setTransactionIsTransfer: vi.fn(), createTransaction: vi.fn() }))
vi.mock('@/app/(app)/transactions/_components/actions', () => ({
  ...actions,
  setTransactionCategory: vi.fn(), createCategoryRule: vi.fn(), deleteImportBatch: vi.fn(), rerunRules: vi.fn(),
}))
vi.mock('@/app/(app)/budgets/_components/actions', () => ({ upsertBudget: vi.fn() }))

const transaction = {
  id: 't1', account_id: 'a1', occurred_on: '2026-12-10', amount: -20, currency: 'EUR', merchant: 'Lidl',
  description: null, category_id: null, is_transfer: false, import_batch_id: 'b', accounts: { name: 'Revolut' }, categories: null,
} as unknown as Transaction & { accounts: { name: string }; categories: null }

let container: HTMLDivElement
let root: Root
const grabbed: { store?: ReturnType<typeof useOptimisticStore> } = {}
function Grab() {
  const store = useOptimisticStore()
  useEffect(() => { grabbed.store = store })
  return null
}

function render(ui: ReactNode) {
  act(() => root.render(
    <ToastProvider><ConnectivityProvider><OptimisticProvider><Grab />{ui}</OptimisticProvider></ConnectivityProvider></ToastProvider>,
  ))
}
const text = () => container.textContent ?? ''
const button = (label: string) => [...container.querySelectorAll('button')].find(b => b.textContent?.includes(label))!

beforeEach(() => {
  vi.clearAllMocks()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  setConnectivity(INITIAL)
})

const table = (
  <TransactionTable
    transactions={[transaction]} categories={[{ id: 'c1', name: 'Groceries', kind: 'expense' }] as Category[]}
    accounts={[{ id: 'a1', name: 'Revolut' }] as Account[]} categoryRules={[]} hasRules={false}
    reportingCurrency="EUR" gbpToEurRate={1} locale="en" latestBatch={null}
  />
)

describe('changes while offline', () => {
  it('leaves the row alone, then works again once online', async () => {
    actions.setTransactionIsTransfer.mockResolvedValue({})
    render(table)
    act(() => setConnectivity({ offline: true }))

    const toggle = button('markAsTransfer')
    expect(toggle.getAttribute('aria-disabled')).toBe('true')
    await act(async () => toggle.click())
    expect(actions.setTransactionIsTransfer).not.toHaveBeenCalled()
    expect(text()).not.toContain('transferBadge')
    expect(text()).toContain('changesDisabled')

    act(() => setConnectivity({ offline: false }))
    expect(button('markAsTransfer').hasAttribute('aria-disabled')).toBe(false)
    await act(async () => button('markAsTransfer').click())
    expect(actions.setTransactionIsTransfer).toHaveBeenCalledWith('t1', true)
  })

  it('keeps what was entered when Retry is tapped offline', async () => {
    actions.createTransaction.mockResolvedValueOnce({ error: 'boom' }).mockResolvedValue({})
    render(null)
    const form = new FormData()
    for (const [key, value] of Object.entries({ id: 'n1', pair_id: 'n2', tx_type: 'expense', occurred_on: '2026-12-22', account_id: 'a1', amount: '-5', currency: 'EUR' })) form.set(key, value)
    await act(async () => grabbed.store!.createTransaction(form))
    act(() => setConnectivity({ offline: true }))
    await act(async () => button('retry').click())
    expect(actions.createTransaction).toHaveBeenCalledTimes(1)
    expect(grabbed.store!.transactions).toEqual([])

    act(() => setConnectivity({ offline: false }))
    await act(async () => button('retry').click())
    expect(actions.createTransaction).toHaveBeenCalledTimes(2)
  })
})
