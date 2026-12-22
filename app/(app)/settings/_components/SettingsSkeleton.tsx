import { useTranslations } from 'next-intl'
import { ScreenHero } from '@/components/layout/ScreenHero'
import { HeroLine, PanelSkeleton } from '@/components/layout/ScreenSkeletons'

export function SettingsSkeleton() {
  const t = useTranslations('Settings')
  return (
    <ScreenHero
      title={t('title')}
      eyebrow={<HeroLine className="w-32" />}
      metric={<HeroLine className="w-56" />}
      subtitle={<HeroLine className="w-48" />}
    >
      <div className="flex flex-col gap-6">
        <PanelSkeleton lines={2} />
        <PanelSkeleton />
        <PanelSkeleton lines={4} />
      </div>
    </ScreenHero>
  )
}
