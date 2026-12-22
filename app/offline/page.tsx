import { getTranslations } from 'next-intl/server'
import { SplashScreen } from '@/components/brand/SplashScreen'
import { RetryButton } from './_components/RetryButton'

/**
 * What the service worker shows for a page it has no copy of. Saved on the device and
 * kept after sign-out, so it must never hold user data.
 */
export default async function OfflinePage() {
  const t = await getTranslations('Offline')
  return (
    <SplashScreen label={t('title')}>
      <div className="flex max-w-xs flex-col items-center gap-5 text-center text-white" data-testid="offline-page">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-h2 font-bold">{t('title')}</h2>
          <p className="text-body-sm text-glass-80">{t('body')}</p>
        </div>
        <RetryButton />
      </div>
    </SplashScreen>
  )
}
