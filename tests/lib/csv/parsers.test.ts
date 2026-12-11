import { describe, it, expect } from 'vitest'
import { parseRevolut } from '@/lib/csv/parsers/revolut'
import { parseMonzo } from '@/lib/csv/parsers/monzo'

describe('parseRevolut', () => {
  const completedRow = {
    Type: 'CARD_PAYMENT',
    'Started Date': '2026-09-01 10:00:00',
    'Completed Date': '2026-09-01 10:05:00',
    Description: 'Tesco',
    Amount: '-25.50',
    Fee: '0.00',
    Currency: 'GBP',
    State: 'COMPLETED',
    Balance: '974.50',
  }

  it('parses a completed card payment', () => {
    const [result] = parseRevolut([completedRow])
    expect(result.occurred_on).toBe('2026-09-01')
    expect(result.amount).toBe(-25.5)
    expect(result.currency).toBe('GBP')
    expect(result.merchant).toBe('Tesco')
    expect(result.description).toBe('Tesco')
    expect(result.is_transfer).toBe(false)
    expect(result.external_id).toBeNull()
    expect(result.raw_category).toBeNull()
  })

  it('keeps PENDING rows, dated by Started Date and flagged pending', () => {
    const pending = { ...completedRow, State: 'PENDING', 'Completed Date': '', Balance: '' }
    const [result] = parseRevolut([pending])
    expect(result.is_pending).toBe(true)
    expect(result.occurred_on).toBe('2026-09-01')
    expect(result.amount).toBe(-25.5)
  })

  it('marks completed rows as not pending', () => {
    expect(parseRevolut([completedRow])[0].is_pending).toBe(false)
  })

  it('skips REVERTED transactions', () => {
    expect(parseRevolut([{ ...completedRow, State: 'REVERTED' }])).toHaveLength(0)
  })

  it('skips FAILED transactions', () => {
    const failed = { ...completedRow, State: 'FAILED' }
    expect(parseRevolut([failed])).toHaveLength(0)
  })

  it('marks TRANSFER type as is_transfer', () => {
    const transfer = { ...completedRow, Type: 'TRANSFER' }
    const [result] = parseRevolut([transfer])
    expect(result.is_transfer).toBe(true)
  })

  it('marks EXCHANGE type as is_transfer', () => {
    const exchange = { ...completedRow, Type: 'EXCHANGE' }
    const [result] = parseRevolut([exchange])
    expect(result.is_transfer).toBe(true)
  })

  it('deducts the Fee column from the amount', () => {
    const [result] = parseRevolut([{ ...completedRow, Amount: '-100.00', Fee: '1.50' }])
    expect(result.amount).toBe(-101.5)
  })

  it('deducts a fee on an incoming amount too', () => {
    const [result] = parseRevolut([{ ...completedRow, Amount: '50.00', Fee: '0.25' }])
    expect(result.amount).toBe(49.75)
  })

  it('handles date with only date part (no time)', () => {
    const row = { ...completedRow, 'Completed Date': '2026-09-15' }
    const [result] = parseRevolut([row])
    expect(result.occurred_on).toBe('2026-09-15')
  })
})

describe('parseMonzo', () => {
  const monzoRow = {
    'Transaction ID': 'tx_abc123def456',
    Date: '2026-09-01',
    Time: '10:30:00',
    Type: 'card_payment',
    Name: 'Waitrose',
    Emoji: '🛒',
    Category: 'groceries',
    Amount: '-18.40',
    Currency: 'GBP',
    'Local amount': '-18.40',
    'Local currency': 'GBP',
    'Notes and #tags': '',
    Address: '',
    Receipt: '',
    Description: 'Waitrose 123',
    'Category split': '',
    'Money Out': '18.40',
    'Money In': '',
  }

  it('parses a Monzo card payment', () => {
    const [result] = parseMonzo([monzoRow])
    expect(result.occurred_on).toBe('2026-09-01')
    expect(result.amount).toBe(-18.4)
    expect(result.currency).toBe('GBP')
    expect(result.merchant).toBe('Waitrose')
    expect(result.external_id).toBe('tx_abc123def456')
    expect(result.raw_category).toBe('groceries')
    expect(result.is_transfer).toBe(false)
  })

  it('marks pot_transfer as is_transfer', () => {
    const transfer = { ...monzoRow, Type: 'pot_transfer' }
    const [result] = parseMonzo([transfer])
    expect(result.is_transfer).toBe(true)
  })

  it('marks round_up as is_transfer', () => {
    const roundUp = { ...monzoRow, Type: 'round_up' }
    const [result] = parseMonzo([roundUp])
    expect(result.is_transfer).toBe(true)
  })

  it('marks pot_payment as is_transfer', () => {
    const potPay = { ...monzoRow, Type: 'pot_payment' }
    const [result] = parseMonzo([potPay])
    expect(result.is_transfer).toBe(true)
  })

  it('marks monzo_to_monzo as is_transfer', () => {
    const m2m = { ...monzoRow, Type: 'monzo_to_monzo' }
    const [result] = parseMonzo([m2m])
    expect(result.is_transfer).toBe(true)
  })

  it('uses Description as fallback if Name is empty', () => {
    const row = { ...monzoRow, Name: '' }
    const [result] = parseMonzo([row])
    expect(result.merchant).toBe('Waitrose 123')
  })

  it('treats the human-readable "Pot transfer" type from real exports as a transfer', () => {
    const [result] = parseMonzo([{ ...monzoRow, Type: 'Pot transfer' }])
    expect(result.is_transfer).toBe(true)
  })

  it('does not treat a "Faster payment" as a transfer', () => {
    const [result] = parseMonzo([{ ...monzoRow, Type: 'Faster payment' }])
    expect(result.is_transfer).toBe(false)
  })
})
