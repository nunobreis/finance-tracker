import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/Sidebar'
import { TabBar } from '@/components/layout/TabBar'
import { MobileNavProvider } from '@/components/layout/MobileNavContext'
import { seedCategoriesIfEmpty } from '@/lib/categories'
import { BootMarker } from '@/components/brand/PageLoading'
import { ToastProvider } from '@/components/ui/Toast'
import { ConnectivityProvider } from '@/components/pwa/ConnectivityProvider'
import { OfflineBanner } from '@/components/pwa/OfflineBanner'
import { PageWarmer } from '@/components/pwa/PageWarmer'
import { UpdateToast } from '@/components/pwa/UpdateToast'
import { OptimisticProvider } from '@/components/optimistic/OptimisticProvider'
import { HapticsProvider } from '@/components/haptics/HapticsProvider'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await seedCategoriesIfEmpty(user.id)

  return (
    <MobileNavProvider>
      <HapticsProvider enabled={user.user_metadata?.haptics !== false}>
        <ToastProvider>
          <ConnectivityProvider>
            <OptimisticProvider>
              <BootMarker />
              <PageWarmer />
              <UpdateToast />
              {/* min-h-dvh: use dynamic viewport height so content clears the iOS toolbar.
                   No overflow-hidden here — the document itself scrolls (not an inner wrapper).
                   The TabBar is position:fixed so it stays anchored to the visible viewport. */}
              <div className="flex min-h-dvh bg-canvas">
                <Sidebar />
                <main className="flex flex-1 flex-col min-w-0 bg-canvas pb-[calc(var(--tabbar-h,80px)+24px+env(safe-area-inset-bottom,0px))] lg:pb-8">
                  <OfflineBanner />
                  {children}
                </main>
                <TabBar />
              </div>
            </OptimisticProvider>
          </ConnectivityProvider>
        </ToastProvider>
      </HapticsProvider>
    </MobileNavProvider>
  )
}
