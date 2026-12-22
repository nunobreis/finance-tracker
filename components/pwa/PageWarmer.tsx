'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { tellWorker } from '@/lib/pwa/worker-client'
import { useConnectivity } from './ConnectivityProvider'

/** Lets the page settle, and skips filters and searches that are still changing. */
const SETTLE_MS = 1500

/**
 * Saves the current page for offline use once the browser is idle. The worker
 * decides whether it is due (at most once per URL every 5 minutes).
 */
export function PageWarmer() {
  const url = `${usePathname()}?${useSearchParams()}`
  const { offline } = useConnectivity()

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || offline || !('serviceWorker' in navigator)) return
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return

    let cancelled = false
    let idle: number | undefined
    const warm = () => {
      if (!cancelled) void navigator.serviceWorker.ready.then(() => {
        if (!cancelled) void tellWorker({ type: 'WARM', url: location.href })
      })
    }
    const timer = setTimeout(() => {
      // Safari has no requestIdleCallback by default; there the delay has to do
      if ('requestIdleCallback' in window) idle = requestIdleCallback(warm, { timeout: 5000 })
      else warm()
    }, SETTLE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
      if (idle !== undefined) cancelIdleCallback(idle)
    }
  }, [url, offline])

  return null
}
