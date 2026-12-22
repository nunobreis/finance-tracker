/**
 * For each mutation: the screen changes before the server answers, and a failed
 * action rolls the change back and shows a toast.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React, { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ToastProvider } from '@/components/ui/Toast'
import { OptimisticProvider } from '@/components/optimistic/OptimisticProvider'
import { TransactionTable } from '@/app/(app)/transactions/_components/TransactionTable'
import { AddTransactionDrawer } from '@/app/(app)/transactions/_components/AddTransactionDrawer'
import { RecentTransactionsPanel } from '@/app/(app)/dashboard/_components/RecentTransactionsPanel'
import { BillsTable } from '@/app/(app)/recurring-bills/_components/BillsTable'
import { BudgetTable } from '@/app/(app)/budgets/_components/BudgetTable'
import { HoldingsTable } from '@/app/(app)/investments/_components/HoldingsTable'
import { RulesSection } from '@/app/(app)/settings/_components/RulesSection'
import type { Account, Category, Holding, RecurringBill, Transaction } from '@/types/database'

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}))
vi.mock('next/link', () => ({ default: ({ children }: { children: ReactNode }) => <a>{children}</a> }))

const actions = vi.hoisted(() => ({
  setTransactionCategory: vi.fn(),
  setTransactionIsTransfer: vi.fn(),
  createTransaction: vi.fn(),
  markBillPaid: vi.fn(),
  upsertBudget: vi.fn(),
  deleteHolding: vi.fn(),
  addRule: vi.fn(),
  deleteRule: vi.fn(),
  updateRuleCategory: vi.fn(),
}))
vi.mock('@/app/(app)/transactions/_components/actions', () => ({
  setTransactionCategory: actions.setTransactionCategory,
  setTransactionIsTransfer: actions.setTransactionIsTransfer,
  createTransaction: actions.createTransaction,
  createCategoryRule: vi.fn(),
  deleteImportBatch: vi.fn(),
  rerunRules: vi.fn(),
}))
vi.mock('@/app/(app)/recurring-bills/_components/actions', () => ({ markBillPaid: actions.markBillPaid, upsertBill: vi.fn() }))
vi.mock('@/app/(app)/budgets/_components/actions', () => ({ upsertBudget: actions.upsertBudget }))
vi.mock('@/app/(app)/investments/actions', () => ({ deleteHolding: actions.deleteHolding, upsertHolding: vi.fn(), refreshPrices: vi.fn() }))
vi.mock('@/app/(app)/settings/actions', () => ({
  addRule: actions.addRule,
  deleteRule: actions.deleteRule,
  updateRuleCategory: actions.updateRuleCategory,
}))

// ---- fixtures ----

const accounts = [{ id: 'a1', name: 'Revolut', currency: 'EUR' }] as Account[]
const categories = [
  { id: 'c1', name: 'Groceries', kind: 'expense' },
  { id: 'c2', name: 'Fun', kind: 'expense' },
] as Category[]
const transaction = {
  id: 't1', account_id: 'a1', occurred_on: '2026-12-10', amount: -20, currency: 'EUR', merchant: 'Lidl',
  description: null, category_id: null, is_transfer: false, import_batch_id: 'b', accounts: { name: 'Revolut' }, categories: null,
} as unknown as Transaction & { accounts: { name: string }; categories: null }

// ---- harness ----

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.clearAllMocks()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

const inFlight: Array<() => void> = []

afterEach(async () => {
  // React links all pending transitions together, so nothing may be left hanging
  await act(async () => { inFlight.splice(0).forEach(finish => finish()) })
  act(() => root.unmount())
  container.remove()
  document.body.style.overflow = ''
  vi.restoreAllMocks()
})

function render(ui: ReactNode) {
  act(() => {
    root.render(
      <ToastProvider>
        <OptimisticProvider>{ui}</OptimisticProvider>
      </ToastProvider>,
    )
  })
}

/** An action that stays in flight until the test settles it. */
function hold(mock: ReturnType<typeof vi.fn>) {
  let settle!: (value: unknown) => void
  let fail!: (reason: unknown) => void
  mock.mockImplementationOnce(() => new Promise((res, rej) => {
    settle = res
    fail = rej
    inFlight.push(() => res({}))
  }))
  return {
    error: () => act(async () => settle({ error: 'boom' })),
    offline: () => act(async () => fail(new TypeError('Failed to fetch'))),
    ok: (value: unknown = {}) => act(async () => settle(value)),
  }
}

const text = () => container.textContent ?? ''
const toastText = () => container.querySelector('[role="status"][aria-live]')?.textContent ?? ''
const click = (el: Element | null | undefined) => act(async () => { (el as HTMLElement).click() })
const button = (label: string) => [...container.querySelectorAll('button')].find(b => b.textContent?.includes(label))
const desktopRow = () => container.querySelector('tbody tr')!

function choose(select: HTMLSelectElement, value: string) {
  return act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, value)
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

const table = () => (
  <TransactionTable
    transactions={[transaction]} categories={categories as never} categoryRules={[]} hasRules={false}
    reportingCurrency="EUR" gbpToEurRate={1.17} locale="en" latestBatch={null} accounts={accounts}
  />
)

// ---- tests ----

describe('setTransactionCategory', () => {
  it('shows the new category at once and rolls back on error', async () => {
    const action = hold(actions.setTransactionCategory)
    render(table())
    await click(desktopRow().querySelector('button'))
    await choose(desktopRow().querySelector('select')!, 'c1')

    expect(desktopRow().textContent).toContain('Groceries')
    await action.error()
    expect(desktopRow().textContent).not.toContain('Groceries')
    expect(toastText()).toContain('categoryFailed')
  })
})

describe('setTransactionIsTransfer', () => {
  it('flips the row at once and rolls back on error', async () => {
    const action = hold(actions.setTransactionIsTransfer)
    render(table())
    await click(desktopRow().querySelector('button[title="markAsTransfer"]'))

    expect(desktopRow().textContent).toContain('transferBadge')
    expect(desktopRow().textContent).toContain('ruleStatus.transferExcluded')
    await action.error()
    expect(desktopRow().textContent).not.toContain('transferBadge')
    expect(toastText()).toContain('transferFailed')
  })

  it('treats a dropped connection as a failure instead of crashing', async () => {
    const action = hold(actions.setTransactionIsTransfer)
    render(table())
    await click(desktopRow().querySelector('button[title="markAsTransfer"]'))
    await action.offline()
    expect(toastText()).toContain('transferFailed')
  })
})

describe('createTransaction', () => {
  const ui = (saved: Transaction[] = []) => (
    <>
      <AddTransactionDrawer accounts={accounts} categories={categories} />
      <RecentTransactionsPanel transactions={saved} categories={categories} accounts={accounts} />
    </>
  )

  async function submit() {
    await click(button('addTransaction'))
    const set = (name: string, value: string) => {
      const input = container.querySelector<HTMLInputElement>(`[name="${name}"]`)!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await act(async () => { set('merchant', 'Padaria'); set('_amount_display', '3.5') })
    await act(async () => {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
  }

  it('closes the sheet and lists a pending row before the server answers', async () => {
    hold(actions.createTransaction)
    render(ui())
    await submit()

    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.querySelector('[data-pending]')?.textContent).toContain('Padaria')
    expect(container.querySelector('[data-pending]')?.textContent).toContain('saving')
  })

  it('shows one row, not two, when the server data arrives', async () => {
    const action = hold(actions.createTransaction)
    render(ui())
    await submit()
    const id = (actions.createTransaction.mock.calls[0][1] as FormData).get('id') as string
    const saved = { ...transaction, id, merchant: 'Padaria', occurred_on: new Date().toISOString().slice(0, 10) }

    // The refreshed list can render while the pending row is still held
    render(ui([saved]))
    expect(text().split('Padaria')).toHaveLength(2)
    await action.ok({ success: true })
    expect(text().split('Padaria')).toHaveLength(2)
    expect(container.querySelector('[data-pending]')).toBeNull()
  })

  it('removes the row on error and retries with the same id', async () => {
    const action = hold(actions.createTransaction)
    render(ui())
    await submit()
    await action.error()

    expect(text()).not.toContain('Padaria')
    expect(toastText()).toContain('transactionFailed')

    hold(actions.createTransaction)
    await click(button('retry'))
    const [first, second] = actions.createTransaction.mock.calls.map(c => (c[1] as FormData).get('id'))
    expect(second).toBe(first)
    expect(text()).toContain('Padaria')
  })
})

describe('markBillPaid', () => {
  const bill = {
    id: 'b1', name: 'Rent', amount: 900, currency: 'EUR', frequency: 'monthly', next_due_on: '2026-12-01',
    reminder_days_before: 3, account_id: 'a1', category_id: null,
  } as RecurringBill

  it('shows Paid and the next date at once, once only, and rolls back on error', async () => {
    const action = hold(actions.markBillPaid)
    render(<BillsTable bills={[bill]} accounts={accounts} categories={[]} />)
    const before = desktopRow().textContent
    await click(button('markPaid'))

    expect(desktopRow().textContent).toContain('paid')
    expect(desktopRow().textContent).not.toBe(before)
    await click(desktopRow().querySelector('button'))
    expect(actions.markBillPaid).toHaveBeenCalledTimes(1)

    await action.error()
    expect(desktopRow().textContent).toBe(before)
    expect(toastText()).toContain('billFailed')
  })
})

describe('upsertBudget', () => {
  const rows = [{ category: categories[0], budgetEur: 100, actualEur: 50, varianceEur: 50, hasBudget: true }]

  it('shows the new amount and bar at once and rolls back on error', async () => {
    const action = hold(actions.upsertBudget)
    render(<BudgetTable rows={rows} categories={categories} currentMonth="2026-12" reportingCurrency="EUR" reportingRate={1} />)
    const bar = () => desktopRow().querySelector<HTMLElement>('[style]')!.style.width

    await click(desktopRow().querySelector('button[aria-label="editBudget"]'))
    const input = container.querySelector<HTMLInputElement>('[name="amount_eur"]')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '200')
    })
    await act(async () => {
      input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(bar()).toBe('25%')
    expect(desktopRow().textContent).toContain('200')
    await action.error()
    expect(bar()).toBe('50%')
    expect(toastText()).toContain('budgetFailed')
  })
})

describe('deleteHolding', () => {
  const rows = [{
    holding: { id: 'h1', symbol: 'VWCE', name: 'All World', asset_type: 'etf', quantity: 2, avg_cost_basis: null, currency: 'EUR' } as Holding,
    computed: { value_eur: 200, cost_eur: 0, pnl_eur: 0, pnl_pct: 0 },
    latestPrice: 100,
    isStale: false,
  }]

  it('removes the row at once and restores it on error', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const action = hold(actions.deleteHolding)
    render(<HoldingsTable rows={rows} accounts={accounts} reportingCurrency="EUR" reportingRate={1} />)
    await click(desktopRow().querySelector('button[aria-label="deleteHolding"]'))

    expect(text()).not.toContain('VWCE')
    await action.error()
    expect(text()).toContain('VWCE')
    expect(toastText()).toContain('holdingDeleteFailed')
  })
})

describe('category rules', () => {
  const rules = [{ id: 'r1', match_text: 'Netflix', match_type: 'equals' as const, category_id: 'c2', created_at: '2026-01-01', categories: { name: 'Fun' } }]
  const ui = <RulesSection rules={rules} categories={categories} />

  it('deleteRule: removed at once, restored on error', async () => {
    const action = hold(actions.deleteRule)
    render(ui)
    await click(desktopRow().querySelector('button[aria-label="deleteRule"]'))
    expect(text()).not.toContain('Netflix')
    await action.error()
    expect(text()).toContain('Netflix')
    expect(toastText()).toContain('ruleDeleteFailed')
  })

  it('updateRuleCategory: changed at once, restored on error', async () => {
    const action = hold(actions.updateRuleCategory)
    render(ui)
    const select = () => desktopRow().querySelector('select')!
    await choose(select(), 'c1')
    expect(select().value).toBe('c1')
    await action.error()
    expect(select().value).toBe('c2')
    expect(toastText()).toContain('ruleUpdateFailed')
  })

  it('addRule: listed at once, removed on error with the text put back', async () => {
    const action = hold(actions.addRule)
    render(ui)
    const input = () => container.querySelector<HTMLInputElement>('input[type="text"], input:not([type])')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), 'Spotify')
      input().dispatchEvent(new Event('input', { bubbles: true }))
    })
    const categorySelect = [...container.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === ''))!
    await choose(categorySelect, 'c2')
    await click([...container.querySelectorAll('button')].find(b => b.textContent === 'addRule'))

    expect(container.querySelector('tbody')!.textContent).toContain('Spotify')
    expect(input().value).toBe('')
    await action.error()
    expect(container.querySelector('tbody')!.textContent).not.toContain('Spotify')
    expect(input().value).toBe('Spotify')
    expect(toastText()).toContain('ruleAddFailed')
  })
})
