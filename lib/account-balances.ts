import type { SupabaseClient } from '@supabase/supabase-js'

/** A row from the `account_balances` SQL function. */
export type AccountTxSum = {
  account_id: string
  tx_sum: number | string
}

/** Opening balance plus transaction total, for each account given. */
export function toBalances(
  accounts: Array<{ id: string; opening_balance: number | string | null }>,
  sums: AccountTxSum[],
): Record<string, number> {
  const sumById = new Map(sums.map(s => [s.account_id, Number(s.tx_sum)]))
  return Object.fromEntries(
    accounts.map(a => [a.id, Number(a.opening_balance ?? 0) + (sumById.get(a.id) ?? 0)]),
  )
}

/**
 * Transaction totals per account, summed in the database so no row limit applies.
 * Transfers are included: money moved between own accounts changes their balances.
 * Without `asOf`, every transaction counts, including future-dated ones.
 */
export async function getAccountTxSums(supabase: SupabaseClient, asOf?: string): Promise<AccountTxSum[]> {
  const { data, error } = await supabase.rpc('account_balances', { as_of: asOf ?? null })
  // Fail loudly: carrying on would show, and snapshot, opening balances as the truth
  if (error) throw new Error(`Could not load account balances: ${error.message}`)
  return (data ?? []) as AccountTxSum[]
}
