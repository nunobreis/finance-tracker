import { describe, it, expect, vi } from 'vitest'
import { getAccountTxSums, toBalances } from '@/lib/account-balances'
import { computeNetWorth } from '@/lib/net-worth'

vi.mock('@/lib/exchange-rates', () => ({ getRate: vi.fn(async () => 1.2) }))

describe('toBalances', () => {
  const account = (id: string, opening: number | string | null) => ({ id, opening_balance: opening })

  it('adds each transaction total to its opening balance, converting numeric strings', () => {
    expect(toBalances(
      [account('a', '100.50'), account('b', 0)],
      [{ account_id: 'b', tx_sum: '-20.25' }, { account_id: 'a', tx_sum: 9.5 }],
    )).toEqual({ a: 110, b: -20.25 })
  })

  it('keeps the opening balance when an account has no row', () => {
    expect(toBalances([account('a', 50), account('b', null)], [])).toEqual({ a: 50, b: 0 })
  })

  it('ignores rows for accounts that were not asked for', () => {
    expect(toBalances([account('a', 1)], [{ account_id: 'inactive', tx_sum: 999 }])).toEqual({ a: 1 })
  })
})

describe('getAccountTxSums', () => {
  const client = (result: unknown) => ({ rpc: vi.fn(async () => result) })

  it.each([
    ['2026-01-31', '2026-01-31'],
    [undefined, null],
  ])('passes as_of %s to the function', async (asOf, sent) => {
    const supabase = client({ data: [], error: null })
    await getAccountTxSums(supabase as never, asOf)
    expect(supabase.rpc).toHaveBeenCalledWith('account_balances', { as_of: sent })
  })

  it('throws rather than reporting every account as untouched', async () => {
    const supabase = client({ data: null, error: { message: 'no such function' } })
    await expect(getAccountTxSums(supabase as never)).rejects.toThrow('no such function')
  })
})

describe('computeNetWorth balances', () => {
  it('uses the database totals for each active account', async () => {
    const accounts = [
      { id: 'a', name: 'Revolut', currency: 'EUR', opening_balance: '100' },
      { id: 'b', name: 'Monzo', currency: 'GBP', opening_balance: 10 },
    ]
    const supabase = {
      auth: { getUser: async () => ({ data: { user: null } }) },
      rpc: async () => ({ data: [{ account_id: 'a', tx_sum: '2500.75' }, { account_id: 'b', tx_sum: -4 }], error: null }),
      from(table: string) {
        const query: Record<string, unknown> = {
          then: (resolve: (v: unknown) => void) => resolve({ data: table === 'accounts' ? accounts : [] }),
        }
        for (const method of ['select', 'eq', 'order', 'limit']) query[method] = () => query
        return query
      },
    }

    const { total_eur, breakdown } = await computeNetWorth(supabase as never)

    expect(breakdown.accounts.map(a => a.balance_native)).toEqual([2600.75, 6])
    expect(total_eur).toBeCloseTo(2600.75 + 6 * 1.2)
  })
})
