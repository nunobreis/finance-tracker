/*
 * Pure reducers behind the optimistic UI. They only shape what is on screen while
 * a server action is in flight; the server's response replaces the result.
 */
import { advanceDueDate } from '@/lib/bills'
import { normalise } from '@/lib/category-rules'
import type { BudgetRow } from '@/lib/budgets'
import type { Category, RecurringFrequency, Transaction } from '@/types/database'

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export type PendingTransaction = Transaction & { pending: true }

export type TransactionPatch =
  | { type: 'category'; id: string; categoryId: string | null }
  | { type: 'transfer'; id: string; isTransfer: boolean }

export function applyTransactionPatch<T extends Pick<Transaction, 'id' | 'category_id' | 'is_transfer'>>(
  rows: T[],
  patch: TransactionPatch,
): T[] {
  return rows.map(row => {
    if (row.id !== patch.id) return row
    return patch.type === 'category'
      ? { ...row, category_id: patch.categoryId }
      : { ...row, is_transfer: patch.isTransfer }
  })
}

/**
 * The rows a createTransaction call is about to insert, built from the same
 * FormData the server receives: one row, or a debit and a credit for a transfer.
 */
export function pendingFromFormData(formData: FormData): PendingTransaction[] {
  const text = (name: string) => ((formData.get(name) as string | null) ?? '').trim() || null
  const isTransfer = formData.get('tx_type') === 'transfer' || formData.get('is_transfer') === 'on'
  const amount = parseFloat(text('amount') ?? '')
  const id = text('id')
  const accountId = text('account_id')
  if (!id || !accountId || !Number.isFinite(amount) || amount === 0) return []

  const base: PendingTransaction = {
    id,
    user_id: '',
    account_id: accountId,
    occurred_on: text('occurred_on') ?? '',
    amount,
    currency: text('currency') ?? 'EUR',
    description: text('description'),
    merchant: text('merchant'),
    category_id: isTransfer ? null : text('category_id'),
    is_transfer: isTransfer,
    transfer_pair_id: null,
    import_batch_id: null,
    external_id: null,
    source: 'manual',
    irs_deduction_override: null,
    created_at: new Date().toISOString(),
    pending: true,
  }

  const linkedId = text('linked_account_id')
  const pairId = text('pair_id')
  if (!isTransfer || !linkedId || !pairId) return [base]
  return [
    { ...base, amount: -Math.abs(amount), transfer_pair_id: pairId },
    { ...base, id: pairId, account_id: linkedId, amount: Math.abs(amount), transfer_pair_id: id },
  ]
}

export type ListFilters = {
  from?: string
  to?: string
  account?: string
  category?: string
  q?: string
}

export function matchesFilters(tx: Transaction, { from, to, account, category, q }: ListFilters): boolean {
  if (from && tx.occurred_on < from) return false
  if (to && tx.occurred_on > to) return false
  if (account && tx.account_id !== account) return false
  if (category === 'uncategorised' || category === 'uncategorized') {
    if (tx.category_id !== null || tx.is_transfer) return false
  } else if (category && tx.category_id !== category) return false
  if (q) {
    const needle = q.toLowerCase()
    if (!`${tx.merchant ?? ''}\n${tx.description ?? ''}`.toLowerCase().includes(needle)) return false
  }
  return true
}

/**
 * Server rows plus the pending ones, newest first. A pending row whose id has
 * already arrived from the server is dropped, so a row can never show twice.
 */
export function mergePending<T extends Pick<Transaction, 'id' | 'occurred_on'>, P extends Pick<Transaction, 'id' | 'occurred_on'>>(
  rows: T[],
  pending: P[],
  limit?: number,
): Array<T | P> {
  const known = new Set(rows.map(r => r.id))
  const fresh = pending.filter(p => !known.has(p.id))
  if (fresh.length === 0) return rows
  // Stable sort: pending rows come first among those of the same date
  const merged = [...fresh, ...rows].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))
  return limit ? merged.slice(0, limit) : merged
}

// ---------------------------------------------------------------------------
// Recurring bills
// ---------------------------------------------------------------------------

/**
 * `from` is the due date the user paid. A bill that has already moved on from it
 * (the server's data arrived) is left alone, so it can't advance twice.
 */
export function markBillPaid<T extends { id: string; next_due_on: string; frequency: string }>(
  bills: T[],
  { id, from }: { id: string; from: string },
): T[] {
  return bills.map(bill =>
    bill.id === id && bill.next_due_on === from
      ? { ...bill, next_due_on: advanceDueDate(from, bill.frequency as RecurringFrequency) }
      : bill,
  )
}

// ---------------------------------------------------------------------------
// Budgets
// ---------------------------------------------------------------------------

export type BudgetChange = { categoryId: string; month: string; amountEur: number }

/** `changes` for other months are ignored. */
export function applyBudgets(
  rows: BudgetRow[],
  changes: BudgetChange[],
  categories: Category[],
  month: string,
): BudgetRow[] {
  let next = rows
  for (const change of changes) {
    if (change.month !== month) continue
    const existing = next.find(r => r.category.id === change.categoryId)
    const category = existing?.category ?? categories.find(c => c.id === change.categoryId)
    if (!category) continue
    const actualEur = existing?.actualEur ?? 0
    const row: BudgetRow = {
      category,
      budgetEur: change.amountEur,
      actualEur,
      varianceEur: change.amountEur - actualEur,
      hasBudget: true,
    }
    next = existing ? next.map(r => (r === existing ? row : r)) : [...next, row]
  }
  return next
}

// ---------------------------------------------------------------------------
// Holdings and category rules
// ---------------------------------------------------------------------------

export function removeById<T extends { id: string }>(rows: T[], id: string): T[] {
  return rows.filter(r => r.id !== id)
}

export function removeHolding<T extends { holding: { id: string } }>(rows: T[], id: string): T[] {
  return rows.filter(r => r.holding.id !== id)
}

export type RuleRow = {
  id: string
  match_text: string
  match_type: 'equals' | 'contains'
  category_id: string
  created_at: string
  categories: { name: string } | null
  pending?: boolean
}

export type RuleChange =
  | { type: 'add'; rule: RuleRow }
  | { type: 'delete'; id: string }
  | { type: 'category'; id: string; categoryId: string; categoryName: string }

export function applyRuleChange(rules: RuleRow[], change: RuleChange): RuleRow[] {
  switch (change.type) {
    case 'delete':
      return removeById(rules, change.id)
    case 'category':
      return rules.map(r =>
        r.id === change.id ? { ...r, category_id: change.categoryId, categories: { name: change.categoryName } } : r,
      )
    case 'add': {
      // addRule upserts on (match type, normalised text): an existing rule changes in place
      const same = (r: RuleRow) =>
        r.match_type === change.rule.match_type && normalise(r.match_text) === normalise(change.rule.match_text)
      return rules.some(same)
        ? rules.map(r => (same(r) ? { ...r, category_id: change.rule.category_id, categories: change.rule.categories } : r))
        : [change.rule, ...rules]
    }
  }
}
