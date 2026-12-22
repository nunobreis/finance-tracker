'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import type { Category } from '@/types/database'
import { getCategoryDisplayName } from '@/lib/categories-utils'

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
  const [editing, setEditing] = useState(false)

  if (!editing) {
    return (
      <button
        onClick={() => { onEditStart(); setEditing(true) }}
        className={
          categoryName
            ? 'inline-flex items-center gap-1 rounded-full bg-separator-subtle px-3 py-1 text-caption font-semibold text-ink hover:bg-teal-tint hover:text-teal transition-colors'
            : 'inline-flex items-center gap-1 rounded-full bg-warning-tint/60 px-3 py-1 text-caption font-semibold text-warning-deep hover:bg-warning-tint transition-colors'
        }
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
      onChange={e => { setEditing(false); onChange(e.target.value || null) }}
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
