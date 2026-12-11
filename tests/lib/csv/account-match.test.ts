import { describe, it, expect } from 'vitest'
import { detectFileCurrency, suggestAccount, accountMismatch } from '@/lib/csv/detect'

const revolut = { id: 'r', name: 'Revolut', institution: null, currency: 'EUR' }
const monzo = { id: 'm', name: 'Monzo', institution: null, currency: 'GBP' }
const accounts = [revolut, monzo]

describe('detectFileCurrency', () => {
  it('returns the most common currency', () => {
    expect(detectFileCurrency([{ Currency: 'GBP' }, { Currency: 'GBP' }, { Currency: 'EUR' }])).toBe('GBP')
  })
  it('reads the Portuguese Revolut header', () => {
    expect(detectFileCurrency([{ Moeda: 'EUR' }])).toBe('EUR')
  })
})

describe('suggestAccount', () => {
  it('picks Monzo for a Monzo file even when Revolut is listed first', () => {
    expect(suggestAccount(accounts, 'monzo', 'GBP')?.id).toBe('m')
  })
  it('picks Revolut for a Revolut file', () => {
    expect(suggestAccount(accounts, 'revolut', 'EUR')?.id).toBe('r')
  })
  it('falls back to currency when no account is named after the bank', () => {
    const plain = [{ id: 'a', name: 'Everyday', currency: 'EUR' }, { id: 'b', name: 'UK', currency: 'GBP' }]
    expect(suggestAccount(plain, 'monzo', 'GBP')?.id).toBe('b')
  })
})

describe('accountMismatch', () => {
  it('blocks a Monzo file going into the Revolut account', () => {
    expect(accountMismatch(revolut, 'monzo', 'GBP')).toBe('bank')
  })
  it('blocks a currency mismatch', () => {
    expect(accountMismatch({ id: 'x', name: 'Joint', currency: 'EUR' }, 'monzo', 'GBP')).toBe('currency')
  })
  it('allows the matching account', () => {
    expect(accountMismatch(monzo, 'monzo', 'GBP')).toBeNull()
  })
})
