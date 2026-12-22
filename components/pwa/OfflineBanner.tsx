'use client'

import { CloudOff } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { formatCachedAt } from '@/lib/pwa/cached-at'
import { useConnectivity } from './ConnectivityProvider'

/** Takes its own space at the top of the page, clear of the notch and the tab bar. */
export function OfflineBanner() {
  const t = useTranslations('Offline')
  const locale = useLocale()
  const { offline, dataTime } = useConnectivity()
  if (!offline) return null

  return (
    <div
      role="status"
      data-testid="offline-banner"
      className="sticky top-0 z-40 bg-ink pt-[env(safe-area-inset-top,0px)] text-white"
    >
      <p className="flex items-center justify-center gap-2 px-4 py-2 text-center text-caption font-semibold">
        <CloudOff size={14} aria-hidden="true" className="shrink-0" />
        <span>
          {dataTime ? t('bannerWithTime', { time: formatCachedAt(dataTime, new Date(), locale) }) : t('banner')}
        </span>
      </p>
    </div>
  )
}
