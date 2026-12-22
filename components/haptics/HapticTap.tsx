'use client'

import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'
import { detectHapticPlatform } from '@/lib/haptics'
import { cn } from '@/lib/utils'
import { useHapticsEnabled } from './HapticsProvider'

const subscribe = () => () => {}
const isIos = () => detectHapticPlatform(navigator) === 'ios'

/**
 * On iPhone, lays an invisible switch over its child so the user's tap produces
 * the system tick, then passes the tap on to the child. Elsewhere it renders the
 * child untouched.
 *
 * `className` must give the wrapper the child's place in the layout.
 */
export function HapticTap({ children, className }: { children: ReactNode; className?: string }) {
  const enabled = useHapticsEnabled()
  const ios = useSyncExternalStore(subscribe, isIos, () => false)

  if (!enabled || !ios) return <>{children}</>

  // The label's activation clicks the switch; that is the moment to forward the tap
  function forward(e: MouseEvent<HTMLInputElement>) {
    e.stopPropagation()
    const host = e.currentTarget.closest('label')?.previousElementSibling
    if (host instanceof HTMLElement) host.click()
  }

  return (
    <span className={cn('haptic-tap relative', className)}>
      {children}
      <label aria-hidden="true" className="absolute inset-0 cursor-pointer" onClick={e => e.stopPropagation()}>
        <input type="checkbox" {...{ switch: '' }} tabIndex={-1} className="absolute inset-0 opacity-0" onClick={forward} />
      </label>
    </span>
  )
}
