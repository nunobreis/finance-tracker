import { describe, it, expect, vi } from 'vitest'
import { computeNetWorth, toHoldingValues } from '@/lib/net-worth'

vi.mock('@/lib/exchange-rates', () => ({ getRate: vi.fn(async () => 1.2) }))

const holding = (id: string, prices: Array<{ price: string }> | null) => ({
  id,
  symbol: id.toUpperCase(),
  currency: 'EUR',
  quantity: '2',
  holding_price_history: prices,
})

describe('toHoldingValues', () => {
  it('uses the embedded latest price and converts numeric strings', () => {
    expect(toHoldingValues([holding('a', [{ price: '10.5' }])])).toEqual([
      { id: 'a', symbol: 'A', currency: 'EUR', latestPrice: 10.5, quantity: 2 },
    ])
  })

  it('leaves out holdings with no price', () => {
    expect(toHoldingValues([holding('a', []), holding('b', null)])).toEqual([])
  })
})

describe('computeNetWorth holdings query', () => {
  it('reads every price in one request, limited to the newest per holding', async () => {
    const tables: string[] = []
    const calls: unknown[][] = []
    const rows = [holding('a', [{ price: '10' }]), holding('b', [{ price: '5' }]), holding('c', [])]
    const supabase = {
      auth: { getUser: async () => ({ data: { user: null } }) },
      rpc: async () => ({ data: [], error: null }),
      from(table: string) {
        tables.push(table)
        const data = table === 'holdings' ? rows : []
        const query: Record<string, unknown> = {
          then: (resolve: (v: unknown) => void) => resolve({ data }),
        }
        for (const method of ['select', 'eq', 'in', 'lte', 'order', 'limit']) {
          query[method] = (...args: unknown[]) => {
            if (table === 'holdings') calls.push([method, ...args])
            return query
          }
        }
        return query
      },
    }

    const result = await computeNetWorth(supabase as never)

    expect(result.total_eur).toBeCloseTo(30)
    expect(tables.filter(t => t.startsWith('holding'))).toEqual(['holdings'])
    expect(calls).toContainEqual(['order', 'price_date', { referencedTable: 'holding_price_history', ascending: false }])
    expect(calls).toContainEqual(['limit', 1, { referencedTable: 'holding_price_history' }])
  })
})

describe('computeNetWorth when holdings fail to load', () => {
  it('throws instead of saving a snapshot without investments', async () => {
    const upsert = vi.fn()
    const supabase = {
      rpc: async () => ({ data: [], error: null }),
      from(table: string) {
        const result = table === 'holdings' ? { data: null, error: { message: 'boom' } } : { data: [] }
        const query: Record<string, unknown> = {
          upsert,
          then: (resolve: (v: unknown) => void) => resolve(result),
        }
        for (const method of ['select', 'eq', 'in', 'lte', 'order', 'limit']) query[method] = () => query
        return query
      },
    }

    await expect(computeNetWorth(supabase as never)).rejects.toThrow('boom')
    expect(upsert).not.toHaveBeenCalled()
  })
})
