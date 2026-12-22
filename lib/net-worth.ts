import type { SupabaseClient } from '@supabase/supabase-js'
import { getRate } from '@/lib/exchange-rates'

export type AccountBalance = {
  id: string
  name: string
  currency: string
  balance: number
}

export type HoldingValueInput = {
  id: string
  symbol: string
  currency: string
  latestPrice: number
  quantity: number
}

type AccountBreakdownItem = {
  id: string
  name: string
  balance_native: number
  currency: string
  balance_eur: number
}

type HoldingBreakdownItem = {
  id: string
  symbol: string
  value_native: number
  currency: string
  value_eur: number
}

export type NetWorthBreakdown = {
  accounts: AccountBreakdownItem[]
  holdings: HoldingBreakdownItem[]
}

export type HoldingWithLatestPrice = {
  id: string
  symbol: string
  currency: string
  quantity: number | string
  /** Newest first, at most one row. */
  holding_price_history: Array<{ price: number | string }> | null
}

/** Holdings with no price yet are left out of net worth. */
export function toHoldingValues(rows: HoldingWithLatestPrice[]): HoldingValueInput[] {
  return rows.flatMap(h => {
    const latest = h.holding_price_history?.[0]
    if (!latest) return []
    return [{
      id: h.id,
      symbol: h.symbol,
      currency: h.currency,
      latestPrice: Number(latest.price),
      quantity: Number(h.quantity),
    }]
  })
}

export function aggregateNetWorth(
  accountBalances: AccountBalance[],
  holdingValues: HoldingValueInput[],
  getEurRate: (currency: string) => number
): { total_eur: number; breakdown: NetWorthBreakdown } {
  const accounts: AccountBreakdownItem[] = accountBalances.map(a => ({
    id: a.id,
    name: a.name,
    balance_native: a.balance,
    currency: a.currency,
    balance_eur: a.balance * getEurRate(a.currency),
  }))

  const holdings: HoldingBreakdownItem[] = holdingValues.map(h => {
    const value_native = h.quantity * h.latestPrice
    return {
      id: h.id,
      symbol: h.symbol,
      value_native,
      currency: h.currency,
      value_eur: value_native * getEurRate(h.currency),
    }
  })

  const total_eur =
    accounts.reduce((s, a) => s + a.balance_eur, 0) +
    holdings.reduce((s, h) => s + h.value_eur, 0)

  return { total_eur, breakdown: { accounts, holdings } }
}

export async function computeNetWorth(
  supabase: SupabaseClient,
  asOf?: string
): Promise<{ total_eur: number; breakdown: NetWorthBreakdown }> {
  // Fetch active accounts
  const { data: accounts } = await supabase
    .from('accounts')
    .select('id, name, currency, opening_balance, created_at')
    .eq('is_active', true)

  const accountList = accounts ?? []

  // Derive balances by summing ALL transactions per account (transfers included —
  // money moved between own accounts / pots / exchanges really changes each
  // account's balance; is_transfer only excludes rows from spending totals),
  // optionally up to asOf date
  const openingDates = Object.fromEntries(accountList.map(a => [a.id, a.created_at.split('T')[0]]))

  let txQuery = supabase
    .from('transactions')
    .select('account_id, amount, occurred_on')
    .in('account_id', accountList.map(a => a.id))

  if (asOf) txQuery = txQuery.lte('occurred_on', asOf)

  const { data: txData } = await txQuery

  const balanceMap: Record<string, number> = {}
  for (const tx of txData ?? []) {
    if (tx.occurred_on <= openingDates[tx.account_id]) continue
    balanceMap[tx.account_id] = (balanceMap[tx.account_id] ?? 0) + Number(tx.amount)
  }

  const accountBalances: AccountBalance[] = accountList.map(a => ({
    id: a.id,
    name: a.name,
    currency: a.currency,
    balance: Number(a.opening_balance ?? 0) + (balanceMap[a.id] ?? 0),
  }))

  // Fetch holdings, each with its latest price, in one request: the embedded
  // order + limit apply per holding (no query per holding)
  const { data: holdingsData, error: holdingsError } = await supabase
    .from('holdings')
    .select('id, symbol, currency, quantity, holding_price_history(price, price_date)')
    .order('price_date', { referencedTable: 'holding_price_history', ascending: false })
    .limit(1, { referencedTable: 'holding_price_history' })

  // Fail loudly: carrying on would save a snapshot with every investment missing
  if (holdingsError) throw new Error(`Could not load holdings: ${holdingsError.message}`)

  const holdingValues = toHoldingValues((holdingsData ?? []) as HoldingWithLatestPrice[])

  // Build rate map for all unique non-EUR currencies
  const currencies = new Set([
    ...accountList.map(a => a.currency),
    ...(holdingsData ?? []).map(h => h.currency),
  ])
  const rateMap: Record<string, number> = { EUR: 1 }
  for (const currency of currencies) {
    if (currency !== 'EUR') {
      rateMap[currency] = await getRate(currency, 'EUR')
    }
  }

  const result = aggregateNetWorth(
    accountBalances,
    holdingValues,
    c => rateMap[c] ?? 1
  )

  // Upsert today's snapshot
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    const today = new Date().toISOString().split('T')[0]
    await supabase.from('net_worth_snapshots').upsert(
      {
        user_id: user.id,
        snapshot_date: today,
        total_eur: result.total_eur,
        breakdown: result.breakdown as unknown as Record<string, unknown>,
      },
      { onConflict: 'user_id,snapshot_date' }
    )
  }

  return result
}
