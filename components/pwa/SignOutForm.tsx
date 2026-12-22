'use client'

import type { ReactNode } from 'react'
import { unstable_rethrow } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useToast } from '@/components/ui/Toast'
import { signOut } from '@/app/(auth)/login/actions'
import { reportNetworkFailure } from '@/lib/pwa/network-events'
import { purgeSavedPages } from '@/lib/pwa/worker-client'
import { useConnectivity } from './ConnectivityProvider'

/** Signs out, removing the saved pages first, while there is still a page to do it from. */
export function SignOutForm({ children }: { children: ReactNode }) {
  const t = useTranslations('Offline')
  const toast = useToast()
  const { offline } = useConnectivity()

  async function handleSignOut() {
    await purgeSavedPages()
    // Only the server can end the session. Say so rather than look signed out.
    if (offline) {
      toast.info(t('signOutOffline'), { key: 'sign-out' })
      return
    }
    try {
      await signOut()
    } catch (error) {
      unstable_rethrow(error) // the redirect to /login
      // The connection dropped, or a new version no longer knows this page's action
      reportNetworkFailure()
      toast.info(t('signOutFailed'), { key: 'sign-out', action: { label: t('reload'), run: () => location.reload() } })
    }
  }

  return <form action={handleSignOut}>{children}</form>
}
