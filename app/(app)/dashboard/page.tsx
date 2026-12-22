import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getTranslations, getLocale } from 'next-intl/server'
import { AsOfPicker } from '@/components/ui/AsOfPicker'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatMonthYear } from '@/lib/utils'
import { DashboardFrame } from './_components/DashboardFrame'
import {
  ListPanelSkeleton,
  QuickActionsSkeleton,
  SpendingCardSkeleton,
  WalletSkeleton,
} from './_components/DashboardSkeleton'
import { WalletSection } from './_components/WalletSection'
import {
  GbpEurValue,
  QuickActionsSection,
  RecentTransactionsSection,
  SpendingSection,
  UpcomingBillsSection,
} from './_components/sections'

function getPeriodBounds(asOf: string, locale: string) {
  const d = new Date(asOf + 'T00:00:00')
  const year = d.getFullYear()
  const month = d.getMonth() + 1
  const yearMonth = `${year}-${String(month).padStart(2, '0')}`
  const start = `${yearMonth}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const monthEnd = `${yearMonth}-${String(lastDay).padStart(2, '0')}`
  // cap the end at asOf so spending only counts up to the selected date
  const end = monthEnd < asOf ? monthEnd : asOf
  const periodLabel = formatMonthYear(d, locale)
  return { start, end, yearMonth, periodLabel }
}

/** Time of day in Lisbon, for the greeting. Server time is UTC, so convert explicitly. */
function getDayPart(): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Lisbon' }).format(new Date()),
  )
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 19) return 'afternoon'
  return 'evening'
}

type SearchParams = Promise<{ asOf?: string }>

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const supabase = await createClient()
  const t = await getTranslations('Dashboard')
  const locale = await getLocale()
  const today = new Date().toISOString().split('T')[0]
  const asOf = params.asOf ?? today
  const period = getPeriodBounds(asOf, locale)

  const { data: { user } } = await supabase.auth.getUser()
  const metadata = user?.user_metadata ?? {}
  const firstName =
    (metadata.first_name as string | undefined) ??
    ((metadata.display_name ?? metadata.full_name) as string | undefined)?.split(' ')[0] ??
    'none'
  const greeting = t('greeting', { part: getDayPart(), name: firstName })

  // Everything below streams in behind its own skeleton; the frame renders at once.
  const netWorthAsOf = asOf === today ? undefined : asOf

  return (
    <DashboardFrame
      greeting={greeting}
      wallet={
        <Suspense fallback={<WalletSkeleton />}>
          <WalletSection asOf={netWorthAsOf} />
        </Suspense>
      }
      desktopWallet={
        <Suspense fallback={<WalletSkeleton className="w-[342px]" />}>
          <WalletSection asOf={netWorthAsOf} className="w-[342px]" />
        </Suspense>
      }
      quickActions={
        <Suspense fallback={<QuickActionsSkeleton />}>
          <QuickActionsSection />
        </Suspense>
      }
      spending={
        <Suspense fallback={<SpendingCardSkeleton />}>
          <SpendingSection {...period} />
        </Suspense>
      }
      recent={
        <Suspense fallback={<ListPanelSkeleton title="recentTransactions" rows={5} large />}>
          <RecentTransactionsSection asOf={asOf} />
        </Suspense>
      }
      bills={
        <Suspense fallback={<ListPanelSkeleton title="upcomingBills" rows={3} />}>
          <UpcomingBillsSection today={today} />
        </Suspense>
      }
      gbpEurRate={
        <Suspense fallback={<Skeleton className="inline-block h-3 w-12 align-middle" />}>
          <GbpEurValue />
        </Suspense>
      }
      asOfPicker={<AsOfPicker asOf={asOf} />}
    />
  )
}
