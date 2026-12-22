import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { computeNetWorth } from '@/lib/net-worth'
import { getLatestRateInfo } from '@/lib/exchange-rates'
import { getReportingCurrency, getReportingRate } from '@/lib/reporting-currency'

/*
 * Data loaders for the dashboard's streamed sections. Each is wrapped in React
 * `cache()` because the mobile and desktop layouts both render every section:
 * without it, each query would run twice per request.
 */

export const getReporting = cache(async () => {
  const currency = await getReportingCurrency()
  return { currency, rate: await getReportingRate(currency) }
})

export const getGbpEur = cache(() => getLatestRateInfo('GBP', 'EUR'))

/** `asOf` is undefined for today, which is the only case that stores a snapshot. */
export const getNetWorth = cache(async (asOf: string | undefined) =>
  computeNetWorth(await createClient(), asOf),
)

export const getAccounts = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.from('accounts').select('*').eq('is_active', true).order('created_at')
  return data ?? []
})

export const getCategories = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.from('categories').select('*')
  return data ?? []
})

export const getBudgets = cache(async (yearMonth: string) => {
  const supabase = await createClient()
  const { data } = await supabase.from('budgets').select('amount_eur').eq('period_month', `${yearMonth}-01`)
  return data ?? []
})

export const getSpending = cache(async (start: string, end: string) => {
  const supabase = await createClient()
  const { data } = await supabase.from('transactions')
    .select('amount, currency, category_id, accounts!inner(is_active)')
    .gte('occurred_on', start).lte('occurred_on', end)
    .eq('is_transfer', false).lt('amount', 0)
    .eq('accounts.is_active', true)
  return data ?? []
})

export const getRecentTransactions = cache(async (asOf: string) => {
  const supabase = await createClient()
  const { data } = await supabase.from('transactions').select('*')
    .lte('occurred_on', asOf)
    .order('occurred_on', { ascending: false }).limit(5)
  return data ?? []
})

export const getUpcomingBills = cache(async (today: string) => {
  const supabase = await createClient()
  const in30Days = new Date(Date.parse(today) + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  const { data } = await supabase.from('recurring_bills').select('*')
    .eq('is_active', true)
    .gte('next_due_on', today).lte('next_due_on', in30Days)
    .order('next_due_on', { ascending: true }).limit(5)
  return data ?? []
})
