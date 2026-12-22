'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useToast } from '@/components/ui/Toast'
import { CACHED_AT_HEADER, PAGE_CACHE, pageKey } from '@/lib/pwa/cache-rules'
import { parseCachedAt } from '@/lib/pwa/cached-at'
import { INITIAL, getConnectivity, isOffline, setConnectivity, subscribeConnectivity } from '@/lib/pwa/connectivity-store'
import { onNetworkFailure } from '@/lib/pwa/network-events'
import { createOfflineGate, type OfflineGate } from '@/lib/pwa/offline-gate'
import { canReachServer } from '@/lib/pwa/reach-server'
import { askWorker } from '@/lib/pwa/worker-client'

const RETRY_MS = 5000

const GateContext = createContext<OfflineGate>(createOfflineGate(false, () => false, () => {}))

export const useConnectivity = () => useSyncExternalStore(subscribeConnectivity, getConnectivity, () => INITIAL)

/** Use on every control that changes data. */
export const useOfflineGate = () => useContext(GateContext)

/** When this page's HTML was cached, or null if it came from the network. */
async function readServedAt(): Promise<Date | null> {
  const answer = parseCachedAt((await askWorker({ type: 'HOW_SERVED' })) as string | null)
  if (answer || navigator.onLine || !('caches' in window)) return answer
  // The worker may have restarted since; opened offline, the page can only be the saved one
  const saved = await caches.match(pageKey(location.href), { cacheName: PAGE_CACHE, ignoreVary: true })
  return parseCachedAt(saved?.headers.get(CACHED_AT_HEADER))
}

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('Offline')
  const toast = useToast()
  const router = useRouter()
  const url = `${usePathname()}?${useSearchParams()}`
  const { offline } = useConnectivity()

  const check = useCallback(async () => {
    const reachable = await canReachServer()
    if (reachable === !isOffline()) return
    if (reachable) {
      setConnectivity({ offline: false, dataTime: new Date() })
      router.refresh()
    } else {
      setConnectivity({ offline: true })
    }
  }, [router])

  // Any page shown while online is fresh
  useEffect(() => {
    if (!isOffline()) setConnectivity({ dataTime: new Date() })
  }, [url])

  useEffect(() => {
    let cancelled = false
    if (!navigator.onLine) setConnectivity({ offline: true })
    void readServedAt().then(servedAt => {
      if (cancelled || !servedAt) return
      // A saved copy: treat as offline until the server answers, then refresh it
      setConnectivity({ offline: true, dataTime: servedAt })
      void check()
    })
    const goOffline = () => setConnectivity({ offline: true })
    const recheck = () => void check()
    const onVisible = () => { if (document.visibilityState === 'visible' && isOffline()) void check() }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', recheck)
    document.addEventListener('visibilitychange', onVisible)
    const stopListening = onNetworkFailure(recheck)
    return () => {
      cancelled = true
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', recheck)
      document.removeEventListener('visibilitychange', onVisible)
      stopListening()
    }
  }, [check])

  useEffect(() => {
    if (!offline) return
    const id = setInterval(() => { if (document.visibilityState === 'visible') void check() }, RETRY_MS)
    return () => clearInterval(id)
  }, [offline, check])

  // Offline, links load the whole page, which the service worker can answer. Next.js
  // does this itself once its own request fails; going straight there skips an empty
  // skeleton. Always listening, so a tap just as the signal drops is caught too.
  useEffect(() => {
    function loadWholePage(event: MouseEvent) {
      if (!isOffline() || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.('a[href]')
      if (!(link instanceof HTMLAnchorElement) || link.target || link.origin !== location.origin) return
      event.preventDefault()
      location.assign(link.href)
    }
    document.addEventListener('click', loadWholePage, true)
    return () => document.removeEventListener('click', loadWholePage, true)
  }, [])

  const gate = useMemo(
    () => createOfflineGate(offline, isOffline, () => toast.info(t('changesDisabled'), { key: 'offline' })),
    [offline, t, toast],
  )

  return (
    <GateContext.Provider value={gate}>{children}</GateContext.Provider>
  )
}
