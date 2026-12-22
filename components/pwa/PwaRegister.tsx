'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useLocale } from 'next-intl'
import { purgeSavedPages, tellWorker } from '@/lib/pwa/worker-client'

/** How often returning to the app may look for a new version. */
const UPDATE_CHECK_MS = 10 * 60 * 1000

/** Registers the service worker (production only) and keeps its saved copies in line. */
export function PwaRegister() {
  const pathname = usePathname()
  const locale = useLocale()

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    let lastCheck = Date.now()
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(() => navigator.storage?.persist?.())
      .catch(() => {})

    // A home-screen app can stay open for days without a page load, which is when
    // browsers normally look for an update
    function checkForUpdate() {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < UPDATE_CHECK_MS) return
      lastCheck = Date.now()
      navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {})
    }
    document.addEventListener('visibilitychange', checkForUpdate)
    return () => document.removeEventListener('visibilitychange', checkForUpdate)
  }, [])

  // After an update or a language change, saved pages are fetched again
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const sync = () => void tellWorker({ type: 'SYNC', locale })
    navigator.serviceWorker.ready.then(sync)
    navigator.serviceWorker.addEventListener('controllerchange', sync)
    return () => navigator.serviceWorker.removeEventListener('controllerchange', sync)
  }, [locale])

  // Covers a session that ended elsewhere or expired
  useEffect(() => {
    if (pathname === '/login') void purgeSavedPages()
  }, [pathname])

  return null
}
