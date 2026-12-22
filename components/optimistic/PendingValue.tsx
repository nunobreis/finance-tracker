'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useOptimisticStore } from './OptimisticProvider'

/**
 * A total computed on the server. It isn't recalculated on the client, so it
 * pulses gently while a change that may affect it is being saved.
 */
export function PendingValue({ children, className }: { children: ReactNode; className?: string }) {
  const { totalsPending } = useOptimisticStore()
  return (
    <span
      data-pending={totalsPending || undefined}
      className={cn(totalsPending && 'animate-pulse motion-reduce:animate-none motion-reduce:opacity-60', className)}
    >
      {children}
    </span>
  )
}
