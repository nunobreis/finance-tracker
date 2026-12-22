import { ASSET_CACHE, PAGE_CACHE } from './cache-rules'

/** What the page can ask the service worker (handled in app/sw.ts). */
export type WorkerMessage =
  | { type: 'WARM'; url: string }
  | { type: 'SYNC'; locale: string }
  | { type: 'PURGE' }
  | { type: 'HOW_SERVED' }
  | { type: 'BUILD' }

const REPLY_TIMEOUT_MS = 1500

/** Sends a message without waiting for an answer. */
export async function tellWorker(message: WorkerMessage) {
  if (!('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration()
  registration?.active?.postMessage(message)
}

/** Sends a message and waits for the answer; null if there is no worker or it stays silent. */
export async function askWorker(message: WorkerMessage): Promise<unknown> {
  if (!('serviceWorker' in navigator)) return null
  const worker = (await navigator.serviceWorker.getRegistration())?.active
  if (!worker) return null
  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = event => resolve(event.data)
    setTimeout(() => resolve(null), REPLY_TIMEOUT_MS)
    worker.postMessage(message, [port2])
  })
}

/**
 * Removes everything saved from the session. The worker goes first because it also
 * discards pages it is still fetching; deleting from here as well covers a page with
 * no working service worker.
 */
export async function purgeSavedPages() {
  if (!('caches' in window)) return
  await askWorker({ type: 'PURGE' })
  await Promise.all([caches.delete(PAGE_CACHE), caches.delete(ASSET_CACHE)])
}
