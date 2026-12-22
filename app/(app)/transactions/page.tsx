import { Suspense } from 'react'
import { getTranslations, getLocale } from 'next-intl/server'
import { formatMonthYear } from '@/lib/utils'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { HeroButton, HeroLine } from '@/components/layout/ScreenSkeletons'
import { TransactionListSkeleton, TransactionSummarySkeleton } from './_components/TransactionsSkeleton'
import {
  AddTransactionSection,
  GbpEurLabel,
  SpentMetric,
  SummarySection,
  TableSection,
  TransactionsSubtitle,
} from './_components/sections'
import Link from 'next/link'

type SearchParams = {
  account?: string
  category?: string
  from?: string
  to?: string
  q?: string
}

function defaultDateRange() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate()
  return {
    from: `${year}-${month}-01`,
    to:   `${year}-${month}-${String(lastDay).padStart(2, '0')}`,
  }
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const t = await getTranslations('Transactions')
  const locale = await getLocale()
  const params = await searchParams
  const defaults = defaultDateRange()
  const filters = {
    from: params.from ?? defaults.from,
    to: params.to ?? defaults.to,
    account: params.account ?? '',
    category: params.category ?? '',
    q: params.q ?? '',
  }
  const monthLabel = formatMonthYear(filters.from, locale)

  // Data-dependent pieces stream in behind their own skeletons. Summary cards and
  // table are separate boundaries over the same cached query.
  return (
    <ScreenHero
      title={t('title')}
      metric={
        <Suspense fallback={<HeroLine className="w-40" />}>
          <SpentMetric filters={filters} />
        </Suspense>
      }
      eyebrow={`${t('spentIn')} ${monthLabel}`}
      subtitle={
        <Suspense fallback={<HeroLine className="w-44" />}>
          <TransactionsSubtitle filters={filters} />
        </Suspense>
      }
      mobileActions={
        <div className="flex items-center gap-2">
          <Link
            href="/transactions/import"
            className="inline-flex items-center gap-1.5 rounded-full bg-glass-15 px-3 py-1.5 text-caption font-semibold text-white border border-glass-30 hover:bg-glass-20"
          >
            {t('importCsv')}
          </Link>
          <Suspense fallback={<HeroButton className="h-9" />}>
            <AddTransactionSection triggerVariant="glass" />
          </Suspense>
        </div>
      }
      desktopActions={
        <div className="flex items-center gap-2">
          {/* Month switcher */}
          <MonthSwitcherPill currentFrom={filters.from} monthLabel={monthLabel} />
          {/* GBP/EUR rate pill */}
          <span className="inline-flex items-center rounded-full border border-separator bg-canvas px-3 h-9 text-caption font-semibold text-text-secondary">
            <Suspense fallback={<HeroLine className="w-28" />}>
              <GbpEurLabel />
            </Suspense>
          </span>
          <Link
            href="/transactions/import"
            className="inline-flex items-center gap-1.5 rounded-full border border-separator bg-canvas px-3 h-9 text-caption font-semibold text-ink hover:bg-surface"
          >
            {t('importCsv')}
          </Link>
          <Suspense fallback={<HeroButton className="h-11" />}>
            <AddTransactionSection />
          </Suspense>
        </div>
      }
    >
      <Suspense fallback={<TransactionSummarySkeleton />}>
        <SummarySection filters={filters} />
      </Suspense>

      <Suspense fallback={<TransactionListSkeleton />}>
        <TableSection filters={filters} />
      </Suspense>
    </ScreenHero>
  )
}

/** Server-renderable pill — posts month offset as search params via a form or uses links */
function MonthSwitcherPill({ currentFrom, monthLabel }: { currentFrom: string; monthLabel: string }) {
  function offsetMonth(from: string, offset: number): { from: string; to: string } {
    const d = new Date(from + 'T00:00:00')
    d.setMonth(d.getMonth() + offset)
    const year  = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const last  = new Date(year, d.getMonth() + 1, 0).getDate()
    return {
      from: `${year}-${month}-01`,
      to:   `${year}-${month}-${String(last).padStart(2, '0')}`,
    }
  }
  const prev = offsetMonth(currentFrom, -1)
  const next = offsetMonth(currentFrom, 1)

  return (
    <span className="inline-flex items-center rounded-full border border-separator bg-canvas h-9 text-caption font-semibold text-ink overflow-hidden">
      <Link
        href={`/transactions?from=${prev.from}&to=${prev.to}`}
        className="flex h-full items-center px-3 hover:bg-surface"
        aria-label="Previous month"
      >
        ←
      </Link>
      <span className="px-2 text-ink">{monthLabel}</span>
      <Link
        href={`/transactions?from=${next.from}&to=${next.to}`}
        className="flex h-full items-center px-3 hover:bg-surface"
        aria-label="Next month"
      >
        →
      </Link>
    </span>
  )
}
