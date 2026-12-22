'use client'

import { CheckCircle } from 'lucide-react'
import { useOfflineGate } from '@/components/pwa/ConnectivityProvider'
import { useTranslations } from 'next-intl'
import { HapticTap } from '@/components/haptics/HapticTap'
import { DrawnCheck } from '@/components/motion/DrawnCheck'
import { haptic } from '@/lib/haptics'

type Props = {
  /** Also locks the button, so a second tap can't skip a period. */
  paid: boolean
  onPay: () => void
}

export function MarkPaidButton({ paid, onPay }: Props) {
  const t = useTranslations('RecurringBills')
  const gate = useOfflineGate()

  function handleClick() {
    haptic('success')
    onPay()
  }

  return (
    <HapticTap className="inline-flex">
      <button
        type="button"
        onClick={gate.run(handleClick)}
        aria-disabled={gate.offline || undefined}
        disabled={paid}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-separator bg-surface px-3 text-caption font-semibold text-teal transition-colors hover:bg-teal-tint/30 disabled:bg-teal-tint/30 cursor-pointer disabled:cursor-default"
      >
        {paid ? <DrawnCheck /> : <CheckCircle size={13} />}
        <span>{paid ? t('paid') : t('markPaid')}</span>
      </button>
    </HapticTap>
  )
}
