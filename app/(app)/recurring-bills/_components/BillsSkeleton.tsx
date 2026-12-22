import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { CardListSkeleton, HeroButton, HeroLine, ListHeadingSkeleton, SummaryRowSkeleton, TableSkeleton } from '@/components/layout/ScreenSkeletons'

export function BillsSkeleton() {
  const t = useTranslations('RecurringBills')
  return (
    <ScreenHero
      title={t('title')}
      eyebrow={<HeroLine className="w-32" />}
      metric={<HeroLine className="w-44" />}
      subtitle={<HeroLine className="w-40" />}
      desktopActions={<HeroButton className="h-11" />}
    >
      <SummaryRowSkeleton />
      <ListHeadingSkeleton />
      <CardListSkeleton className="lg:hidden" />
      <TableSkeleton />
    </ScreenHero>
  )
}
