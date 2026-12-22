import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { HeroButton, HeroLine, TableSkeleton } from '@/components/layout/ScreenSkeletons'
import { Skeleton, SkeletonCircle, SkeletonText } from '@/components/ui/Skeleton'

/** Search bar, filter rows and list: stands in for TransactionSection. */
export function TransactionListSkeleton() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-full rounded-full" />
        <div className="flex flex-col gap-2 lg:hidden">
          <Skeleton className="h-8 w-40 self-center rounded-full" />
          <Skeleton className="mb-0.5 h-8 w-full rounded-full" />
          <Skeleton className="h-8 w-full rounded-full" />
        </div>
        <Skeleton className="mb-0.5 hidden h-8 w-2/3 rounded-full lg:block" />
      </div>
      {/* "Undo last import" banner */}
      <Skeleton className="h-[52px] w-full rounded-[12px] lg:hidden" />
      <div className="divide-y divide-separator overflow-hidden rounded-2xl border border-separator bg-surface lg:hidden">
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="px-4">
            <div className="flex items-center gap-3 py-3">
              <SkeletonCircle className="h-11 w-11" />
              <div className="flex flex-1 flex-col gap-0.5">
                <span className="text-body"><SkeletonText className="w-32" /></span>
                <span className="text-caption"><SkeletonText className="w-24" /></span>
              </div>
              <span className="text-body"><SkeletonText className="w-16" /></span>
            </div>
            <div className="mb-2 text-caption"><SkeletonText className="ml-auto w-24" /></div>
          </div>
        ))}
      </div>
      <TableSkeleton rows={8} />
    </>
  )
}

/**
 * Desktop summary cards (mirrors TransactionSummary). The third card is sized for
 * the "latest import" variant, the usual state since data arrives by CSV.
 */
export function TransactionSummarySkeleton() {
  return (
    <div className="hidden lg:grid lg:grid-cols-3 lg:gap-4">
      {[0, 1, 2].map(i => (
        <div key={i} className="flex flex-col gap-1.5 rounded-2xl border border-separator/80 bg-surface p-4 shadow-xs">
          <span className="text-caption"><SkeletonText className="w-28" /></span>
          <span className="text-h2"><SkeletonText className="w-32" /></span>
          <span className="text-caption"><SkeletonText className="w-44" /></span>
          {i === 2 && <Skeleton className="mt-1 h-8 w-32 rounded-full" />}
        </div>
      ))}
    </div>
  )
}

export function TransactionsSkeleton() {
  const t = useTranslations('Transactions')
  return (
    <ScreenHero
      title={t('title')}
      eyebrow={<HeroLine className="w-32" />}
      metric={<HeroLine className="w-40" />}
      subtitle={<HeroLine className="w-44" />}
      mobileActions={<><HeroButton className="h-9" /><HeroButton className="h-9" /></>}
      desktopActions={<><HeroButton className="h-9 w-40" /><HeroButton className="h-9" /><HeroButton className="h-11" /></>}
    >
      <TransactionSummarySkeleton />
      <TransactionListSkeleton />
    </ScreenHero>
  )
}
