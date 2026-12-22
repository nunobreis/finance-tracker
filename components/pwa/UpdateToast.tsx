'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { useToast } from '@/components/ui/Toast'
import { askWorker } from '@/lib/pwa/worker-client'

/** Offers a reload when a newer version takes over while the app is open. */
export function UpdateToast() {
  const t = useTranslations('Offline')
  const toast = useToast()

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    async function onNewWorker() {
      const build = await askWorker({ type: 'BUILD' })
      // Opening the app after a deploy loads the new page first and its worker second
      if (!build || build === process.env.NORTE_BUILD_ID) return
      toast.info(t('updated'), { key: 'update', action: { label: t('reload'), run: () => location.reload() } })
    }
    navigator.serviceWorker.addEventListener('controllerchange', onNewWorker)
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onNewWorker)
  }, [t, toast])

  return null
}
