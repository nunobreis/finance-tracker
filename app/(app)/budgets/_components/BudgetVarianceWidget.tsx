'use client'

import { useTranslations, useLocale } from 'next-intl'
import { formatMoney, cn } from '@/lib/utils'
import { getCategoryDisplayName } from '@/lib/categories-utils'
import type { BudgetRow } from '@/lib/budgets'

type MonthData = {
  label: string
  rows: BudgetRow[]
}

type Props = {
  months: MonthData[]
  reportingCurrency: string
  reportingRate: number
}

// One grid for the header and every category row, so month labels sit
// directly above their bars. On mobile the category name spans the row above.
const GRID = 'grid grid-cols-3 gap-x-4 lg:grid-cols-[10rem_repeat(3,minmax(0,1fr))]'

export function BudgetVarianceWidget({
  months,
  reportingCurrency,
  reportingRate,
}: Props) {
  const t = useTranslations('Budgets')
  const tCat = useTranslations('Categories')
  const locale = useLocale()

  if (months.every(m => m.rows.length === 0)) return null

  const money = (eur: number) => formatMoney(eur * reportingRate, reportingCurrency, locale)
  const anyBudget = months.some(m => m.rows.some(r => r.hasBudget))

  // Categories ordered by total spend across the window, largest first
  const totals = new Map<string, number>()
  for (const m of months) {
    for (const r of m.rows) {
      totals.set(r.category.name, (totals.get(r.category.name) ?? 0) + r.actualEur + (r.hasBudget ? r.budgetEur : 0))
    }
  }
  const categoryNames = [...totals.keys()].sort((a, b) => totals.get(b)! - totals.get(a)!)

  return (
    <div className="rounded-[16px] bg-canvas p-4 lg:rounded-[20px] lg:border lg:border-separator/80 lg:bg-surface lg:p-6 lg:shadow-xs">
      <h3 className="mb-4 text-body font-bold text-ink">{t('budgetVsActual')}</h3>

      {!anyBudget && (
        <p className="mb-4 rounded-xl bg-teal-tint/60 px-3 py-2 text-caption text-text-secondary">
          {t('varianceNoBudgetsHint')}
        </p>
      )}

      {/* Month headers — same grid as the rows below */}
      <div className={cn(GRID, 'mb-2 border-b border-separator pb-2')}>
        <div className="hidden lg:block" />
        {months.map(month => (
          <p key={month.label} className="text-caption font-medium text-text-secondary">
            {month.label}
          </p>
        ))}
      </div>

      <div className="divide-y divide-separator/60">
        {categoryNames.map(name => {
          const rows = months.map(m => m.rows.find(r => r.category.name === name))
          // Each category is scaled to its own largest value, so small categories stay readable
          const scale = Math.max(
            ...rows.flatMap(r => (r ? [r.actualEur, r.hasBudget ? r.budgetEur : 0] : [0])),
            1
          )
          return (
            <div key={name} className={cn(GRID, 'items-center gap-y-1.5 py-2.5')}>
              <p className="col-span-3 truncate text-caption font-semibold text-ink lg:col-span-1">
                {getCategoryDisplayName({ name }, tCat)}
              </p>
              {rows.map((row, i) => {
                const isOver = !!row && row.hasBudget && row.actualEur > row.budgetEur
                return (
                  <div key={months[i].label} className="min-w-0 space-y-1">
                    {anyBudget && (
                      <Bar
                        pct={row?.hasBudget ? (row.budgetEur / scale) * 100 : 0}
                        className="bg-teal-tint"
                        label={row?.hasBudget ? money(row.budgetEur) : null}
                      />
                    )}
                    <Bar
                      pct={row?.actualEur ? (row.actualEur / scale) * 100 : 0}
                      className={isOver ? 'bg-negative' : 'bg-teal'}
                      label={row?.actualEur ? money(row.actualEur) : null}
                      labelClassName={isOver ? 'text-negative' : undefined}
                    />
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex gap-4 text-caption text-text-secondary">
        {anyBudget && (
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-4 rounded-xs bg-teal-tint" /> {t('budgeted')}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-4 rounded-xs bg-teal" /> {t('actual')}
        </div>
        {anyBudget && (
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-4 rounded-xs bg-negative" /> {t('overBudget')}
          </div>
        )}
      </div>
    </div>
  )
}

function Bar({
  pct,
  className,
  label,
  labelClassName,
}: {
  pct: number
  className: string
  label: string | null
  labelClassName?: string
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2.5 min-w-0 flex-1">
        {label && (
          <div
            className={cn('h-full rounded-xs', className)}
            style={{ width: `${Math.max(pct, 2)}%` }}
          />
        )}
      </div>
      <span
        className={cn(
          'w-[4.5rem] shrink-0 text-right text-label tabular-nums',
          label ? 'text-text-secondary' : 'text-text-muted',
          labelClassName
        )}
      >
        {label ?? '—'}
      </span>
    </div>
  )
}
