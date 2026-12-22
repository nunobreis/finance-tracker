'use client'

import { CheckCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'

type Props = {
  /** Just marked, still saving. The button is locked so a second tap can't skip a period. */
  paid: boolean
  onPay: () => void
}

export function MarkPaidButton({ paid, onPay }: Props) {
  const t = useTranslations('RecurringBills')

  return (
    <button
      type="button"
      onClick={onPay}
      disabled={paid}
      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-separator bg-surface px-3 text-caption font-semibold text-teal transition-colors hover:bg-teal-tint/30 disabled:bg-teal-tint/30 cursor-pointer disabled:cursor-default"
    >
      <CheckCircle size={13} />
      <span>{paid ? t('paid') : t('markPaid')}</span>
    </button>
  )
}
