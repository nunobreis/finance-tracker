'use client'

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

type ToastItem = { id: number; message: string; retry?: () => void }

type ToastApi = { error: (message: string, options?: { retry?: () => void }) => void }

const ToastContext = createContext<ToastApi>({ error: () => {} })

export const useToast = () => useContext(ToastContext)

const MAX_VISIBLE = 3
const DISMISS_AFTER_MS = 5000

/** Drops the oldest plain toasts over the limit. Ones offering Retry are never dropped. */
function trim(list: ToastItem[]) {
  let excess = list.length - MAX_VISIBLE
  return list.filter(t => excess <= 0 || t.retry || !excess--)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('Toast')
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => setToasts(list => list.filter(x => x.id !== id)), [])

  const api = useMemo<ToastApi>(() => ({
    error(message, options) {
      const id = ++nextId.current
      setToasts(list => trim([...list, { id, message, retry: options?.retry }]))
      // A toast offering Retry stays until dealt with: it is the only copy of what was entered
      if (!options?.retry) setTimeout(() => dismiss(id), DISMISS_AFTER_MS)
    },
  }), [dismiss])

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
            className="shake pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-body-sm font-medium text-white shadow-lg"
          >
            <span className="min-w-0 flex-1">{toast.message}</span>
            {toast.retry && (
              <button
                type="button"
                onClick={() => { dismiss(toast.id); toast.retry?.() }}
                className="shrink-0 cursor-pointer font-bold text-teal"
              >
                {t('retry')}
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
