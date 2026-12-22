'use client'

import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { setHapticsEnabled } from '@/lib/haptics'

const HapticsContext = createContext(true)

export const useHapticsEnabled = () => useContext(HapticsContext)

export function HapticsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  useEffect(() => setHapticsEnabled(enabled), [enabled])
  return <HapticsContext.Provider value={enabled}>{children}</HapticsContext.Provider>
}
