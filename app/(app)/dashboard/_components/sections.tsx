import { computeSpent } from '@/lib/summary'
import { SpendingCard } from './SpendingCard'
import { RecentTransactionsPanel } from './RecentTransactionsPanel'
import { UpcomingBillsPanel } from './UpcomingBillsPanel'
import { DashboardQuickActions } from './DashboardQuickActions'
import {
  getAccounts,
  getBudgets,
  getCategories,
  getGbpEur,
  getRecentTransactions,
  getReporting,
  getSpending,
  getUpcomingBills,
} from './dashboard-data'

export async function QuickActionsSection() {
  const [accounts, categories] = await Promise.all([getAccounts(), getCategories()])
  return <DashboardQuickActions accounts={accounts} categories={categories} />
}

type Period = { start: string; end: string; yearMonth: string; periodLabel: string }

export async function SpendingSection({ start, end, yearMonth, periodLabel }: Period) {
  const [budgets, spending, categories, rateInfo, { currency, rate }] = await Promise.all([
    getBudgets(yearMonth),
    getSpending(start, end),
    getCategories(),
    getGbpEur(),
    getReporting(),
  ])
  const budgeted = budgets.reduce((s, b) => s + Number(b.amount_eur), 0)
  const excluded = new Set(categories.filter(c => c.exclude_from_spending).map(c => c.id))
  const spent = computeSpent(spending, excluded, (amount, txCurrency) =>
    txCurrency === 'GBP' ? amount * rateInfo.rate : amount,
  )
  return (
    <SpendingCard
      spent={spent * rate}
      budgeted={budgeted * rate}
      reportingCurrency={currency}
      periodLabel={periodLabel}
    />
  )
}

export async function RecentTransactionsSection({ asOf }: { asOf: string }) {
  const [transactions, categories, accounts] = await Promise.all([
    getRecentTransactions(asOf),
    getCategories(),
    getAccounts(),
  ])
  return <RecentTransactionsPanel transactions={transactions} categories={categories} accounts={accounts} asOf={asOf} />
}

export async function UpcomingBillsSection({ today }: { today: string }) {
  const [bills, categories, accounts] = await Promise.all([
    getUpcomingBills(today),
    getCategories(),
    getAccounts(),
  ])
  return <UpcomingBillsPanel bills={bills} categories={categories} accounts={accounts} />
}

export async function GbpEurValue() {
  const { rate } = await getGbpEur()
  return <>{rate.toFixed(4)}</>
}
