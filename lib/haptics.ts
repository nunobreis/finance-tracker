/*
 * Haptic feedback. Call `haptic()` synchronously inside the tap handler, never
 * after an await: browsers only allow it in response to the user.
 *
 * Android vibrates from here. iPhone can't: since iOS 26.5 Safari ignores
 * script-driven switch clicks, so the tick comes from the user's own tap landing
 * on an invisible switch (see components/haptics/HapticTap.tsx).
 */

export type HapticKind = 'tap' | 'success' | 'warning'

export type HapticPlatform = 'ios' | 'vibrate' | 'none'

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  success: [10, 40, 10],
  warning: [30, 60, 30],
}

type NavigatorLike = { userAgent: string; maxTouchPoints?: number; vibrate?: unknown }

export function detectHapticPlatform(nav: NavigatorLike | undefined): HapticPlatform {
  if (!nav) return 'none'
  // iPadOS identifies itself as a Mac, but Macs have no touch points
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && (nav.maxTouchPoints ?? 0) > 1)
  if (ios) return 'ios'
  return typeof nav.vibrate === 'function' ? 'vibrate' : 'none'
}

let enabled = true

/** Kept in step with the user's setting by HapticsProvider. */
export function setHapticsEnabled(value: boolean) {
  enabled = value
}

export function haptic(kind: HapticKind) {
  if (!enabled || typeof navigator === 'undefined') return
  if (detectHapticPlatform(navigator) === 'vibrate') navigator.vibrate(PATTERNS[kind])
}
