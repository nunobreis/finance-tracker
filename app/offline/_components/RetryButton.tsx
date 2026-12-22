'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { canReachServer } from '@/lib/pwa/reach-server'
import { Button } from '@/components/ui/Button'

/** This page is shown at the address that failed, so a reload is a retry. */
function retry() {
  if (location.pathname === '/offline') location.replace(new URL('/dashboard', location.origin))
  else location.reload()
}

export function RetryButton() {
  const t = useTranslations('Offline')

  useEffect(() => {
    // A weak signal fires `online` for nothing, and a reload then would also cancel a
    // tap on Back, so make sure first
    const retryIfReachable = async () => { if (await canReachServer()) retry() }
    window.addEventListener('online', retryIfReachable)
    return () => window.removeEventListener('online', retryIfReachable)
  }, [])

  return <Button variant="glass" onClick={retry}>{t('retry')}</Button>
}
