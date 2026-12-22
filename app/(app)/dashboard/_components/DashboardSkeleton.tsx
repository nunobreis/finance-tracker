import { useTranslations } from 'next-intl'
import { Skeleton, SkeletonCircle, SkeletonText } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'
import { DashboardFrame } from './DashboardFrame'

/* Each section skeleton mirrors the class names of the component it stands in for. */

export function WalletSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative aspect-[342/252] w-full max-w-[342px] shrink-0', className)}>
      <Skeleton tone="glass" className="h-full w-full rounded-[26px]" />
    </div>
  )
}

export function QuickActionsSkeleton() {
  return (
    <div className="flex w-full items-center justify-around lg:w-auto lg:justify-end lg:gap-6">
      {[0, 1, 2, 3].map(i => (
        <div key={i} className="flex min-w-16 flex-col items-center justify-center gap-2">
          <SkeletonCircle tone="glass" className="h-14 w-14" />
          <span className="text-label leading-tight"><SkeletonText tone="glass" className="w-12" /></span>
        </div>
      ))}
    </div>
  )
}

export function SpendingCardSkeleton() {
  const t = useTranslations('Dashboard')
  return (
    <div className="flex flex-col gap-2.5 rounded-[16px] bg-canvas p-4 lg:gap-3.5 lg:rounded-[20px] lg:border lg:border-separator/80 lg:bg-surface lg:p-6 lg:shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-caption font-semibold text-text-secondary lg:text-body lg:font-bold lg:text-ink">
          {t('spendingThisMonth')}
        </span>
        <span className="text-caption"><SkeletonText className="w-20" /></span>
      </div>
      <div className="text-h1-sm lg:text-h1"><SkeletonText className="w-32" /></div>
      <Skeleton className="h-2 w-full rounded-full" />
      <div className="text-caption"><SkeletonText className="w-40" /></div>
    </div>
  )
}

function RowSkeleton() {
  return (
    <div className="flex w-full items-center gap-3 py-3">
      <SkeletonCircle className="h-11 w-11" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body"><SkeletonText className="w-32" /></span>
        <span className="text-caption"><SkeletonText className="w-44" /></span>
      </div>
      <span className="text-body"><SkeletonText className="w-16" /></span>
    </div>
  )
}

export function ListPanelSkeleton({ title, rows, large }: { title: 'recentTransactions' | 'upcomingBills'; rows: number; large?: boolean }) {
  const t = useTranslations('Dashboard')
  return (
    <div className="flex flex-col lg:rounded-[20px] lg:border lg:border-separator/80 lg:bg-surface lg:p-6 lg:shadow-xs">
      <div className="flex items-center justify-between pt-2 pb-1 lg:pt-0 lg:pb-2">
        <h3 className={cn('text-body font-bold text-ink', large && 'lg:text-h2')}>{t(title)}</h3>
        <span className="text-body-sm"><SkeletonText className="w-12" /></span>
      </div>
      <div className="flex flex-col divide-y divide-separator-subtle">
        {Array.from({ length: rows }, (_, i) => <RowSkeleton key={i} />)}
      </div>
    </div>
  )
}

export function AsOfSkeleton() {
  return <Skeleton className="h-[38px] w-40 rounded-full" />
}

export function DashboardSkeleton() {
  return (
    <DashboardFrame
      greeting={<SkeletonText tone="glass" className="w-48" />}
      wallet={<WalletSkeleton />}
      desktopWallet={<WalletSkeleton className="w-[342px]" />}
      quickActions={<QuickActionsSkeleton />}
      spending={<SpendingCardSkeleton />}
      recent={<ListPanelSkeleton title="recentTransactions" rows={5} large />}
      bills={<ListPanelSkeleton title="upcomingBills" rows={3} />}
      gbpEurRate={<Skeleton className="inline-block h-3 w-12 align-middle" />}
      asOfPicker={<AsOfSkeleton />}
    />
  )
}
