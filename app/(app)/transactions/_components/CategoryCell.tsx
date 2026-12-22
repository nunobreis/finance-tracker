'use client'

import { useState } from 'react'
import { useOfflineGate } from '@/components/pwa/ConnectivityProvider'
import { useTranslations } from 'next-intl'
import type { Category } from '@/types/database'
import { getCategoryDisplayName } from '@/lib/categories-utils'
import { cn } from '@/lib/utils'

type Props = {
  categoryId: string | null
  categoryName: string | null
  categories: Pick<Category, 'id' | 'name'>[]
  onChange: (categoryId: string | null) => void
  onEditStart: () => void
}

export function CategoryCell({ categoryId, categoryName, categories, onChange, onEditStart }: Props) {
  const t = useTranslations('Transactions')
  const tCat = useTranslations('Categories')
  const gate = useOfflineGate()
  const [editing, setEditing] = useState(false)
  // Set by a pick, so the chip pops for a change but not when the list first shows
  const [popped, setPopped] = useState(false)

  if (!editing) {
    return (
      <button
        onClick={gate.run(() => { onEditStart(); setEditing(true) })}
        aria-disabled={gate.offline || undefined}
        onAnimationEnd={() => setPopped(false)}
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-3 py-1 text-caption font-semibold transition-colors',
          categoryName
            ? 'bg-separator-subtle text-ink hover:bg-teal-tint hover:text-teal'
            : 'bg-warning-tint/60 text-warning-deep hover:bg-warning-tint',
          popped && 'chip-pop',
        )}
      >
        {categoryName ? getCategoryDisplayName({ name: categoryName }, tCat) : t('form.noCategory')}
        <span aria-hidden className="text-[10px] opacity-60">▾</span>
      </button>
    )
  }

  return (
    <select
      autoFocus
      defaultValue={categoryId ?? ''}
      onChange={e => { setEditing(false); setPopped(true); onChange(e.target.value || null) }}
      onBlur={() => setEditing(false)}
      className="rounded-full border border-teal bg-surface px-3 py-1 text-caption font-semibold text-ink outline-none"
    >
      <option value="">{t('form.noCategory')}</option>
      {categories.map(cat => (
        <option key={cat.id} value={cat.id}>{getCategoryDisplayName(cat, tCat)}</option>
      ))}
    </select>
  )
}
