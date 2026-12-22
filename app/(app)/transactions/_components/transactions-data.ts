import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getRate } from '@/lib/exchange-rates'
import { getReportingCurrency, getReportingRate } from '@/lib/reporting-currency'
import { buildSearchOrFilter } from '@/lib/category-rules'
import type { CategoryRule } from '@/types/database'
import type { TransactionSection } from './TransactionSection'

/*
 * Data loaders for the streamed sections of the transactions screen, wrapped in
 * React `cache()` so sections that need the same data share one query. Arguments
 * are primitives because `cache()` compares them by identity.
 */

export type TransactionFiltersInput = {
  from: string
  to: string
  account: string
  category: string
  q: string
}

export const getReference = cache(async () => {
  const supabase = await createClient()
  const [accounts, categories] = await Promise.all([
    supabase.from('accounts').select('*').eq('is_active', true).order('created_at'),
    supabase.from('categories').select('id, user_id, name, parent_category_id, kind, is_system, irs_deduction, income_type, exclude_from_spending').order('name'),
  ])
  return { accounts: accounts.data ?? [], categories: categories.data ?? [] }
})

export const getRules = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase
    .from('category_rules')
    .select('id, match_text, match_key, match_type, category_id, created_at')
    .order('created_at', { ascending: false })
  return (data ?? []) as CategoryRule[]
})

export const getGbpToEur = cache(() => getRate('GBP', 'EUR'))

export const getReporting = cache(async () => {
  const currency = await getReportingCurrency()
  return { currency, rate: await getReportingRate(currency) }
})

type LatestBatchRow = {
  id: string
  filename: string | null
  row_count: number | null
  imported_at: string
}

/** Latest completed import batch, shown with an undo action. */
export const getLatestBatch = cache(async (): Promise<LatestBatchRow | null> => {
  const supabase = await createClient()
  const { data } = await supabase
    .from('import_batches')
    .select('id, filename, row_count, imported_at, accounts(name)')
    .eq('status', 'completed')
    .order('imported_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const row = data as LatestBatchRow | null
  return row && { id: row.id, filename: row.filename, row_count: row.row_count, imported_at: row.imported_at }
})

const queryTransactions = cache(async (from: string, to: string, account: string, category: string, q: string) => {
  const supabase = await createClient()
  let query = supabase
    .from('transactions')
    .select('*, accounts!inner(name, is_active), categories(id, name, kind, irs_deduction, income_type)')
    .gte('occurred_on', from)
    .lte('occurred_on', to)
    .eq('accounts.is_active', true)
    .order('occurred_on', { ascending: false })

  if (account) query = query.eq('account_id', account)

  if (category === 'uncategorised' || category === 'uncategorized') {
    query = query.is('category_id', null).eq('is_transfer', false)
  } else if (category) {
    query = query.eq('category_id', category)
  }

  if (q) {
    const orFilter = buildSearchOrFilter(q)
    if (orFilter) query = query.or(orFilter)
  }

  const { data } = await query
  return (data ?? []) as Parameters<typeof TransactionSection>[0]['transactions']
})

export const getTransactions = ({ from, to, account, category, q }: TransactionFiltersInput) =>
  queryTransactions(from, to, account, category, q)

/** Uncategorised count for the active period/account. */
export async function getUncategorisedCount({ from, to, account }: TransactionFiltersInput) {
  const supabase = await createClient()
  let query = supabase
    .from('transactions')
    .select('id, accounts!inner(is_active)', { count: 'exact', head: true })
    .gte('occurred_on', from)
    .lte('occurred_on', to)
    .is('category_id', null)
    .eq('is_transfer', false)
    .eq('accounts.is_active', true)
  if (account) query = query.eq('account_id', account)
  const { count } = await query
  return count ?? 0
}

/** Header and summary-card figures, in the reporting currency. */
export async function getTotals(filters: TransactionFiltersInput) {
  const [transactions, { categories }, { currency: reportingCurrency, rate: reportingRate }, gbpToEurRate] =
    await Promise.all([getTransactions(filters), getReference(), getReporting(), getGbpToEur()])

  const excluded = new Set(categories.filter(c => c.exclude_from_spending).map(c => c.id))
  const nonTransfers = transactions.filter(tx => !tx.is_transfer)

  // Convert each native amount to EUR, then EUR to the reporting currency.
  const toReporting = (amount: number, currency: string) => {
    if (currency === reportingCurrency) return amount
    const toEur = currency === 'GBP' ? amount * gbpToEurRate : amount
    return toEur * reportingRate
  }
  const eligible = nonTransfers.filter(tx => !(tx.category_id !== null && excluded.has(tx.category_id)))
  const sum = (sign: 1 | -1) =>
    eligible
      .filter(tx => Number(tx.amount) * sign > 0)
      .reduce((s, tx) => s + toReporting(Number(tx.amount), tx.currency), 0)

  return {
    reportingCurrency,
    reportingRate,
    gbpToEurRate,
    transferCount: transactions.length - nonTransfers.length,
    incomeCount: nonTransfers.filter(tx => Number(tx.amount) > 0).length,
    expenseCount: nonTransfers.filter(tx => Number(tx.amount) < 0).length,
    totalOutReporting: sum(-1),
    totalInReporting: sum(1),
  }
}
