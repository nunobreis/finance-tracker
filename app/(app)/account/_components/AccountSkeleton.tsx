import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { HeroLine, PanelSkeleton } from '@/components/layout/ScreenSkeletons'

export function AccountSkeleton() {
  const t = useTranslations('Account')
  return (
    <ScreenHero
      title={t('title')}
      eyebrow={<HeroLine className="w-32" />}
      metric={<HeroLine className="w-56" />}
      subtitle={<HeroLine className="w-48" />}
    >
      <div className="flex flex-col gap-4">
        <PanelSkeleton />
      </div>
    </ScreenHero>
  )
}
