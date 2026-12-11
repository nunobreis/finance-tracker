export function detectFormat(headers: string[]): 'revolut' | 'monzo' | null {
  // English Revolut export
  if (headers.includes('Started Date') && headers.includes('Completed Date')) {
    return 'revolut'
  }
  // Portuguese Revolut export
  if (headers.includes('Data de início') && headers.includes('Data de Conclusão')) {
    return 'revolut'
  }
  if (headers.includes('Transaction ID') && headers.includes('Money Out')) {
    return 'monzo'
  }
  return null
}

type AccountLike = { id: string; name: string; institution?: string | null; currency: string }

const BANKS = ['revolut', 'monzo'] as const

function bankOf(a: AccountLike): (typeof BANKS)[number] | null {
  const label = `${a.name} ${a.institution ?? ''}`.toLowerCase()
  return BANKS.find(b => label.includes(b)) ?? null
}

/** Most common value of the file's Currency column (Revolut PT export: "Moeda"). */
export function detectFileCurrency(records: Record<string, string>[]): string | null {
  const counts: Record<string, number> = {}
  for (const r of records) {
    const c = (r['Currency'] || r['Moeda'] || '').trim().toUpperCase()
    if (c) counts[c] = (counts[c] ?? 0) + 1
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  return top ? top[0] : null
}

/** The account a file most likely belongs to: same bank by name, then same currency. */
export function suggestAccount<A extends AccountLike>(
  accounts: A[],
  format: 'revolut' | 'monzo',
  fileCurrency: string | null
): A | null {
  const sameBank = accounts.filter(a => bankOf(a) === format)
  const pool = sameBank.length ? sameBank : accounts.filter(a => bankOf(a) === null)
  const byCurrency = fileCurrency ? pool.filter(a => a.currency === fileCurrency) : pool
  if (byCurrency.length === 1) return byCurrency[0]
  if (sameBank.length === 1) return sameBank[0]
  return null
}

/** Why this file can't go into this account, or null if it can. */
export function accountMismatch(
  account: AccountLike,
  format: 'revolut' | 'monzo',
  fileCurrency: string | null
): 'bank' | 'currency' | null {
  const bank = bankOf(account)
  if (bank && bank !== format) return 'bank'
  if (fileCurrency && fileCurrency !== account.currency) return 'currency'
  return null
}
