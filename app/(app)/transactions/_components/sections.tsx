import { getLocale, getTranslations } from 'next-intl/server'
import { CountUp } from '@/components/motion/CountUp'
import { PendingValue } from '@/components/optimistic/PendingValue'
import { AddTransactionDrawer } from './AddTransactionDrawer'
import { TransactionSection } from './TransactionSection'
import { TransactionSummary } from './TransactionSummary'
import {
  getGbpToEur,
  getLatestBatch,
  getReference,
  getReporting,
  getRules,
  getTotals,
  getTransactions,
  getUncategorisedCount,
  type TransactionFiltersInput,
} from './transactions-data'

type Props = { filters: TransactionFiltersInput }

export async function SpentMetric({ filters }: Props) {
  const [locale, totals] = await Promise.all([getLocale(), getTotals(filters)])
  return <PendingValue><CountUp value={-Math.abs(totals.totalOutReporting)} currency={totals.reportingCurrency} locale={locale} /></PendingValue>
}

export async function TransactionsSubtitle({ filters }: Props) {
  const [t, locale, totals] = await Promise.all([getTranslations('Transactions'), getLocale(), getTotals(filters)])
  return (
    <span className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <span className="text-positive-tint lg:text-positive">{t('incomeLabel')} · <PendingValue><CountUp value={totals.totalInReporting} currency={totals.reportingCurrency} locale={locale} signDisplay="always" /></PendingValue></span>
      {totals.transferCount > 0 && (
        <span className="text-glass-70 lg:text-text-secondary">{t('transfersExcluded', { count: totals.transferCount })}</span>
      )}
    </span>
  )
}

export async function GbpEurLabel() {
  return <>GBP / EUR · {(await getGbpToEur()).toFixed(4)}</>
}

export async function AddTransactionSection({ triggerVariant }: { triggerVariant?: 'glass' }) {
  const { accounts, categories } = await getReference()
  return <AddTransactionDrawer accounts={accounts} categories={categories} triggerVariant={triggerVariant} />
}

export async function SummarySection({ filters }: Props) {
  const [locale, totals, transactions, { categories }, latestBatch] = await Promise.all([
    getLocale(),
    getTotals(filters),
    getTransactions(filters),
    getReference(),
    getLatestBatch(),
  ])
  return (
    <TransactionSummary
      {...totals}
      transactions={transactions}
      categories={categories}
      locale={locale}
      from={filters.from}
      latestBatch={latestBatch}
    />
  )
}

export async function TableSection({ filters }: Props) {
  const [locale, transactions, reference, categoryRules, uncategorisedCount, { currency }, gbpToEurRate, latestBatch] =
    await Promise.all([
      getLocale(),
      getTransactions(filters),
      getReference(),
      getRules(),
      getUncategorisedCount(filters),
      getReporting(),
      getGbpToEur(),
      getLatestBatch(),
    ])
  return (
    <TransactionSection
      accounts={reference.accounts}
      categories={reference.categories}
      currentAccount={filters.account}
      currentCategory={filters.category}
      currentFrom={filters.from}
      currentTo={filters.to}
      currentQ={filters.q}
      uncategorisedCount={uncategorisedCount}
      transactions={transactions}
      categoryRules={categoryRules}
      hasRules={categoryRules.length > 0}
      reportingCurrency={currency}
      gbpToEurRate={gbpToEurRate}
      locale={locale}
      latestBatch={latestBatch && { id: latestBatch.id, filename: latestBatch.filename, row_count: latestBatch.row_count }}
    />
  )
}
