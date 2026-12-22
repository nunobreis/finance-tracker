import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { CardSkeleton, HeroButton, HeroLine, ListHeadingSkeleton, SummaryRowSkeleton } from '@/components/layout/ScreenSkeletons'

export function AccountsSkeleton() {
  const t = useTranslations('Accounts')
  return (
    <ScreenHero
      title={t('title')}
      eyebrow={<HeroLine className="w-44" />}
      metric={<HeroLine className="w-48" />}
      subtitle={<HeroLine className="w-40" />}
      mobileActions={<HeroButton className="h-9 w-36" />}
      desktopActions={<><HeroButton className="h-[38px] w-40" /><HeroButton className="h-11" /></>}
    >
      <SummaryRowSkeleton />
      <ListHeadingSkeleton />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </ScreenHero>
  )
}
