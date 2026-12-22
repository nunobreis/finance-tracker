'use client'

/*
 * Optimistic state for changes made in one component but shown in another: a new
 * transaction (entered in a sheet, listed elsewhere) and a budget (also editable
 * from the page header). Changes confined to one list are kept in that list.
 */
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { useOfflineGate } from '@/components/pwa/ConnectivityProvider'
import { useTranslations } from 'next-intl'
import { useToast } from '@/components/ui/Toast'
import { runAction } from '@/lib/run-action'
import { useOptimisticChanges } from '@/lib/use-optimistic-changes'
import { pendingFromFormData, type BudgetChange, type PendingTransaction } from '@/lib/optimistic'
import { createTransaction } from '@/app/(app)/transactions/_components/actions'
import { upsertBudget } from '@/app/(app)/budgets/_components/actions'

type State = { transactions: PendingTransaction[]; budgets: BudgetChange[]; totalsPending: boolean }

type Change =
  | { type: 'transactions'; rows: PendingTransaction[] }
  | { type: 'budget'; change: BudgetChange }
  | { type: 'totals' }

const EMPTY: State = { transactions: [], budgets: [], totalsPending: false }

function reduce(state: State, change: Change): State {
  switch (change.type) {
    case 'transactions':
      return { ...state, transactions: [...change.rows, ...state.transactions], totalsPending: true }
    case 'budget':
      return { ...state, budgets: [...state.budgets, change.change], totalsPending: true }
    case 'totals':
      return { ...state, totalsPending: true }
  }
}

type Api = State & {
  createTransaction: (formData: FormData) => void
  saveBudget: (formData: FormData) => void
  /** Shimmers the totals until the returned function is called. */
  markTotalsPending: () => () => void
}

const OptimisticContext = createContext<Api>({
  ...EMPTY,
  createTransaction: () => {},
  saveBudget: () => {},
  markTotalsPending: () => () => {},
})

export const useOptimisticStore = () => useContext(OptimisticContext)

export function OptimisticProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('Toast')
  const toast = useToast()
  const gate = useOfflineGate()
  const [state, add] = useOptimisticChanges(EMPTY, reduce)

  const submitTransaction = useCallback(
    async function submit(formData: FormData) {
      // Reached from Retry: keep the toast, it holds what was entered
      if (gate.blocked()) return toast.error(t('transactionFailed'), { retry: () => submit(formData) })
      const done = add({ type: 'transactions', rows: pendingFromFormData(formData) })
      const { ok } = await runAction(() => createTransaction(null, formData))
      done()
      // Retrying reuses the same ids, so a row that did reach the server isn't added twice
      if (!ok) toast.error(t('transactionFailed'), { retry: () => submit(formData) })
    },
    [add, gate, t, toast],
  )

  const saveBudget = useCallback(
    async function submit(formData: FormData) {
      if (gate.blocked()) return toast.error(t('budgetFailed'), { retry: () => submit(formData) })
      const done = add({
        type: 'budget',
        change: {
          categoryId: formData.get('category_id') as string,
          month: formData.get('period_month') as string,
          amountEur: parseFloat(formData.get('amount_eur') as string),
        },
      })
      const { ok } = await runAction(() => upsertBudget(null, formData))
      done()
      if (!ok) toast.error(t('budgetFailed'), { retry: () => submit(formData) })
    },
    [add, gate, t, toast],
  )

  const markTotalsPending = useCallback(() => add({ type: 'totals' }), [add])

  const api = useMemo(
    () => ({ ...state, createTransaction: submitTransaction, saveBudget, markTotalsPending }),
    [state, submitTransaction, saveBudget, markTotalsPending],
  )

  return <OptimisticContext.Provider value={api}>{children}</OptimisticContext.Provider>
}
