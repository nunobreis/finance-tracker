import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { WealthNav } from '@/components/layout/WealthNav'
import { CardListSkeleton, HeroButton, HeroLine, ListHeadingSkeleton, SummaryRowSkeleton, TableSkeleton } from '@/components/layout/ScreenSkeletons'

export function InvestmentsSkeleton() {
  const t = useTranslations('Investments')
  return (
    <ScreenHero
      title={t('title')}
      subNav={<WealthNav />}
      eyebrow={<HeroLine className="w-36" />}
      metric={<HeroLine className="w-48" />}
      subtitle={<HeroLine className="w-56" />}
      mobileActions={<HeroButton className="h-9 w-32" />}
      desktopActions={<><HeroButton className="h-11 w-32" /><HeroButton className="h-11" /></>}
    >
      <SummaryRowSkeleton />
      <ListHeadingSkeleton />
      <CardListSkeleton className="lg:hidden" />
      <TableSkeleton />
    </ScreenHero>
  )
}
