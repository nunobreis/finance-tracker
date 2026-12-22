const TIMEOUT_MS = 4000

/** Can we reach the server? The manifest is a tiny public file the worker never answers for. */
export async function canReachServer() {
  if (!navigator.onLine) return false
  try {
    const response = await fetch('/manifest.webmanifest', {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    return response.ok
  } catch {
    return false
  }
}
