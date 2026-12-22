import { describe, it, expect } from 'vitest'
import {
  applyBudgets,
  applyRuleChange,
  applyTransactionPatch,
  markBillPaid,
  matchesFilters,
  mergePending,
  pendingFromFormData,
  removeById,
  type RuleRow,
} from '@/lib/optimistic'
import { advanceDueDate } from '@/lib/bills'
import type { Category, Transaction } from '@/types/database'

const form = (fields: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}

const tx = (over: Partial<Transaction>) =>
  ({ id: 't1', account_id: 'a1', occurred_on: '2026-12-10', category_id: null, is_transfer: false, merchant: 'Lidl', description: null, ...over }) as Transaction

describe('applyTransactionPatch', () => {
  it('changes only the targeted row', () => {
    const rows = [tx({}), tx({ id: 't2' })]
    const next = applyTransactionPatch(rows, { type: 'category', id: 't1', categoryId: 'c1' })
    expect(next[0].category_id).toBe('c1')
    expect(next[1]).toBe(rows[1])
    expect(rows[0].category_id).toBeNull()
  })

  it('flips the transfer flag', () => {
    expect(applyTransactionPatch([tx({})], { type: 'transfer', id: 't1', isTransfer: true })[0].is_transfer).toBe(true)
  })
})

describe('pendingFromFormData', () => {
  const base = { id: 'x', tx_type: 'expense', account_id: 'a1', occurred_on: '2026-12-20', amount: '-12.5', currency: 'EUR', merchant: ' Lidl ' }

  it('builds one row with the client id', () => {
    expect(pendingFromFormData(form(base))).toEqual([
      expect.objectContaining({ id: 'x', amount: -12.5, merchant: 'Lidl', category_id: null, pending: true }),
    ])
  })

  it('builds a debit and a credit for a transfer', () => {
    const rows = pendingFromFormData(form({ ...base, tx_type: 'transfer', amount: '50', pair_id: 'y', linked_account_id: 'a2' }))
    expect(rows.map(r => [r.id, r.account_id, r.amount, r.transfer_pair_id])).toEqual([
      ['x', 'a1', -50, 'y'],
      ['y', 'a2', 50, 'x'],
    ])
  })

  it('returns nothing for a form the server would reject', () => {
    expect(pendingFromFormData(form({ ...base, amount: '' }))).toEqual([])
  })
})

describe('matchesFilters', () => {
  const row = tx({ merchant: 'Continente', category_id: 'c1' })
  it('applies date, account, category and search', () => {
    expect(matchesFilters(row, { from: '2026-12-01', to: '2026-12-31', account: '', category: '', q: '' })).toBe(true)
    expect(matchesFilters(row, { from: '2027-01-01' })).toBe(false)
    expect(matchesFilters(row, { account: 'a2' })).toBe(false)
    expect(matchesFilters(row, { category: 'uncategorised' })).toBe(false)
    expect(matchesFilters(row, { q: 'contin' })).toBe(true)
    expect(matchesFilters(row, { q: 'lidl' })).toBe(false)
  })
})

describe('mergePending', () => {
  const rows = [tx({ id: 'a', occurred_on: '2026-12-20' }), tx({ id: 'b', occurred_on: '2026-12-01' })]

  it('places a pending row by date', () => {
    const merged = mergePending(rows, [tx({ id: 'p', occurred_on: '2026-12-10' })])
    expect(merged.map(r => r.id)).toEqual(['a', 'p', 'b'])
  })

  it('never shows a row twice once the server has it', () => {
    expect(mergePending(rows, [tx({ id: 'a' })])).toBe(rows)
  })

  it('respects the limit', () => {
    expect(mergePending(rows, [tx({ id: 'p', occurred_on: '2026-12-30' })], 2).map(r => r.id)).toEqual(['p', 'a'])
  })
})

describe('markBillPaid', () => {
  it('advances the due date exactly as the server does', () => {
    const bills = [{ id: 'b1', next_due_on: '2026-10-22', frequency: 'monthly' }]
    const [paid] = markBillPaid(bills, { id: 'b1', from: '2026-10-22' })
    expect(paid).toMatchObject({ next_due_on: '2026-11-22' })
  })

  it('does not advance again once the server data has moved on', () => {
    const bills = [{ id: 'b1', next_due_on: '2026-11-22', frequency: 'monthly' }]
    expect(markBillPaid(bills, { id: 'b1', from: '2026-10-22' })).toEqual(bills)
  })

  it.each([
    ['weekly', '2026-03-29', '2026-04-05'],
    ['monthly', '2026-10-25', '2026-11-25'],
    ['quarterly', '2026-01-15', '2026-04-15'],
    ['yearly', '2026-03-29', '2027-03-29'],
  ] as const)('is not shifted by clock changes (%s)', (frequency, from, to) => {
    expect(advanceDueDate(from, frequency)).toBe(to)
  })
})

describe('applyBudgets', () => {
  const categories = [{ id: 'c1', name: 'Food', kind: 'expense' }, { id: 'c2', name: 'Fun', kind: 'expense' }] as Category[]
  const rows = [{ category: categories[0], budgetEur: 100, actualEur: 40, varianceEur: 60, hasBudget: true }]

  it('updates the amount and variance', () => {
    expect(applyBudgets(rows, [{ categoryId: 'c1', month: '2026-12', amountEur: 200 }], categories, '2026-12')[0])
      .toMatchObject({ budgetEur: 200, varianceEur: 160 })
  })

  it('adds a row for a category without one', () => {
    expect(applyBudgets(rows, [{ categoryId: 'c2', month: '2026-12', amountEur: 50 }], categories, '2026-12')).toHaveLength(2)
  })

  it('ignores other months', () => {
    expect(applyBudgets(rows, [{ categoryId: 'c1', month: '2027-01', amountEur: 1 }], categories, '2026-12')).toBe(rows)
  })
})

describe('removeById and applyRuleChange', () => {
  const rule: RuleRow = { id: 'r1', match_text: 'Lidl', match_type: 'equals', category_id: 'c1', created_at: '2026-01-01', categories: { name: 'Food' } }

  it('removes by id', () => {
    expect(removeById([rule], 'r1')).toEqual([])
    expect(applyRuleChange([rule], { type: 'delete', id: 'r1' })).toEqual([])
  })

  it('changes a category', () => {
    expect(applyRuleChange([rule], { type: 'category', id: 'r1', categoryId: 'c2', categoryName: 'Fun' })[0].category_id).toBe('c2')
  })

  it('adds a new rule first, and updates a matching one in place', () => {
    const added = { ...rule, id: 'p', match_text: 'Aldi', pending: true }
    expect(applyRuleChange([rule], { type: 'add', rule: added }).map(r => r.id)).toEqual(['p', 'r1'])
    const same = { ...rule, id: 'p', match_text: ' lidl', category_id: 'c2' }
    expect(applyRuleChange([rule], { type: 'add', rule: same })).toEqual([{ ...rule, category_id: 'c2' }])
  })
})
