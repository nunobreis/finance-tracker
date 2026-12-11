import type { NormalisedRow } from '@/lib/csv/normalize'
import { parseAmount, extractDate } from '@/lib/csv/normalize'

// Revolut types that represent internal/own-account movements
const REVOLUT_TRANSFER_TYPES = new Set(['TRANSFER', 'EXCHANGE'])

const round2 = (n: number) => Math.round(n * 100) / 100

export function parseRevolut(records: Record<string, string>[]): NormalisedRow[] {
  return records
    .filter(r => {
      const state = (r['State'] || r['Estado'] || '').trim().toUpperCase()
      const completedDate = (r['Completed Date'] || r['Data de Conclusão'] || '').trim()
      const startedDate = (r['Started Date'] || r['Data de início'] || '').trim()
      if (state === 'COMPLETED' || state === 'CONCLUÍDA') return !!completedDate
      // Pending card payments already reduce the balance Revolut shows
      if (state === 'PENDING' || state === 'PENDENTE') return !!startedDate
      return false
    })
    .map(r => {
      const state = (r['State'] || r['Estado'] || '').trim().toUpperCase()
      const isPending = state === 'PENDING' || state === 'PENDENTE'
      const startedDate = (r['Started Date'] || r['Data de início'] || '').trim()
      const raw = r['Description'] || r['Descrição'] || ''
      const description = raw.trim() || null
      const type = (r['Type'] || r['Tipo'] || '').trim().toUpperCase()
      return {
        occurred_on: extractDate(
          isPending ? startedDate : (r['Completed Date'] || r['Data de Conclusão'] || '')
        ),
        // Revolut reports fees in a separate column; the balance moves by Amount − Fee
        amount: round2(
          parseAmount(r['Amount'] || r['Montante'] || '0') -
            Math.abs(parseAmount(r['Fee'] || r['Comissão'] || r['Taxa'] || '0') || 0)
        ),
        currency: (r['Currency'] || r['Moeda'] || 'EUR').trim(),
        description,
        merchant: description,
        external_id: null,
        is_transfer: REVOLUT_TRANSFER_TYPES.has(type),
        raw_category: null,
        is_pending: isPending,
      }
    })
}
