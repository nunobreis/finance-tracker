import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { CardListSkeleton, HeroButton, HeroLine, ListHeadingSkeleton, SummaryRowSkeleton, TableSkeleton } from '@/components/layout/ScreenSkeletons'

export function BudgetsSkeleton() {
  const t = useTranslations('Budgets')
  return (
    <ScreenHero
      title={t('title')}
      eyebrow={<HeroLine className="w-44" />}
      metric={<HeroLine className="w-52" />}
      subtitle={<span className="flex flex-col gap-2"><span className="mt-1 h-2 lg:hidden" /><HeroLine className="w-56" /></span>}
      mobileActions={<HeroButton />}
      desktopActions={<><HeroButton className="h-[38px] w-36" /><HeroButton className="h-11" /></>}
    >
      <SummaryRowSkeleton />
      <ListHeadingSkeleton />
      <CardListSkeleton count={4} className="lg:hidden" />
      <TableSkeleton />
    </ScreenHero>
  )
}
