import { reportNetworkFailure } from '@/lib/pwa/network-events'

/**
 * Calls a server action and reports whether it worked. A dropped connection makes
 * the call throw, and an error thrown inside a transition would replace the whole
 * screen, so it is turned into an ordinary failure here.
 */
export async function runAction<T extends { error?: string }>(
  call: () => Promise<T>,
): Promise<{ ok: true; result: T } | { ok: false }> {
  try {
    const result = await call()
    return result?.error ? { ok: false } : { ok: true, result }
  } catch {
    reportNetworkFailure()
    return { ok: false }
  }
}
