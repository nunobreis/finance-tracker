/** Matches --dur-base in app/globals.css. */
export const DUR_BASE_MS = 200
/** Matches --dur-slow in app/globals.css. */
export const DUR_SLOW_MS = 320

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** False where exit animations can't or shouldn't run, so callers remove things at once. */
export function canAnimateExit(): boolean {
  return typeof Element !== 'undefined' && typeof Element.prototype.getAnimations === 'function' && !prefersReducedMotion()
}

/** Gives a row's collapse animation time to finish before it is removed. */
export function exitDelay(): Promise<void> {
  return canAnimateExit() ? new Promise(resolve => setTimeout(resolve, DUR_BASE_MS)) : Promise.resolve()
}

/** The value `progress` (0–1) of the way from `from` to `to`, easing out. */
export function countStep(from: number, to: number, progress: number): number {
  if (progress >= 1) return to
  const eased = 1 - Math.pow(1 - Math.max(progress, 0), 4)
  return from + (to - from) * eased
}
