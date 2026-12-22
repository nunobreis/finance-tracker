import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { WealthNav } from '@/components/layout/WealthNav'
import { CardListSkeleton, HeroButton, HeroLine, SummaryRowSkeleton } from '@/components/layout/ScreenSkeletons'
import { Skeleton } from '@/components/ui/Skeleton'

export function NetWorthSkeleton() {
  const t = useTranslations('NetWorth')
  return (
    <ScreenHero
      title={t('title')}
      subNav={<WealthNav />}
      eyebrow={<HeroLine className="w-32" />}
      metric={<HeroLine className="w-48" />}
      subtitle={<HeroLine className="w-44" />}
      mobileActions={<HeroButton className="h-9 w-36" />}
      desktopActions={<HeroButton className="h-[38px] w-40" />}
    >
      <SummaryRowSkeleton />
      <Skeleton className="h-72 w-full rounded-[20px]" />
      <CardListSkeleton count={2} />
    </ScreenHero>
  )
}
