'use client'

import { Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

type Props = { onDelete: () => void }

export function DeleteHoldingButton({ onDelete }: Props) {
  const t = useTranslations('Investments')

  function handleDelete() {
    if (confirm(t('deleteConfirm'))) onDelete()
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-negative-tint hover:text-negative cursor-pointer"
      aria-label={t('deleteHolding')}
    >
      <Trash2 size={14} />
    </button>
  )
}
