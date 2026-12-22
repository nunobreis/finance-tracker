'use client'

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

type ToastAction = { label: string; run: () => void }

type ToastItem = { id: number; message: string; tone: 'error' | 'info'; key?: string; action?: ToastAction }

type ToastApi = {
  error: (message: string, options?: { retry?: () => void }) => void
  /** `key` replaces an earlier toast with the same key instead of stacking. */
  info: (message: string, options?: { key?: string; action?: ToastAction }) => void
}

const ToastContext = createContext<ToastApi>({ error: () => {}, info: () => {} })

export const useToast = () => useContext(ToastContext)

const MAX_VISIBLE = 3
const DISMISS_AFTER_MS = 5000

/** Drops the oldest plain toasts over the limit. Ones offering an action are never dropped. */
function trim(list: ToastItem[]) {
  let excess = list.length - MAX_VISIBLE
  return list.filter(t => excess <= 0 || t.action || !excess--)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('Toast')
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => setToasts(list => list.filter(x => x.id !== id)), [])

  const api = useMemo<ToastApi>(() => {
    function show(toast: Omit<ToastItem, 'id'>) {
      const id = ++nextId.current
      setToasts(list => trim([...list.filter(x => !toast.key || x.key !== toast.key), { ...toast, id }]))
      // A toast offering an action stays until dealt with: for Retry, it is the only copy
      // of what was entered
      if (!toast.action) setTimeout(() => dismiss(id), DISMISS_AFTER_MS)
    }
    return {
      error: (message, options) =>
        show({ message, tone: 'error', action: options?.retry && { label: t('retry'), run: options.retry } }),
      info: (message, options) => show({ message, tone: 'info', ...options }),
    }
  }, [dismiss, t])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--tabbar-h,80px)+12px+env(safe-area-inset-bottom,0px))] z-[90] flex flex-col items-center gap-2 lg:inset-x-auto lg:right-6 lg:bottom-6 lg:items-end"
      >
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={cn(toast.tone === 'error' && 'shake', 'pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-body-sm font-medium text-white shadow-lg')}
          >
            <span className="min-w-0 flex-1">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => { dismiss(toast.id); toast.action?.run() }}
                className="shrink-0 cursor-pointer font-bold text-teal"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label={t('dismiss')}
              className="shrink-0 cursor-pointer rounded-full p-1 text-glass-70 hover:text-white"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
