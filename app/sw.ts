/// <reference lib="webworker" />
/*
 * Norte's service worker: last-seen pages offline, read-only. Built by
 * app/sw.js/route.ts during `next build` and registered in production only.
 */
import {
  CacheFirst,
  CacheableResponsePlugin,
  ExpirationPlugin,
  NetworkFirst,
  Serwist,
  Strategy,
  type PrecacheEntry,
  type SerwistPlugin,
  type StrategyHandler,
} from 'serwist'
import {
  ASSET_CACHE,
  BUILD_HEADER,
  CACHED_AT_HEADER,
  MAX_PAGES,
  MAX_PAGE_AGE_SECONDS,
  NETWORK_TIMEOUT_SECONDS,
  OFFLINE_CACHE,
  PAGE_CACHE,
  isCacheablePath,
  isCacheableResponse,
  isCompletePage,
  isWarmDue,
  pageKey,
} from '../lib/pwa/cache-rules'
import { parseCachedAt } from '../lib/pwa/cached-at'
import type { WorkerMessage } from '../lib/pwa/worker-client'

declare const self: ServiceWorkerGlobalScope & { __SW_MANIFEST: (PrecacheEntry | string)[] | undefined }

const BUILD = process.env.NORTE_BUILD_ID!
const OFFLINE_URL = '/offline'
const LOCALE_HEADER = 'x-norte-locale'

/** Goes up on every purge, so a page requested before it is never stored after it. */
let generation = 0
/** When each page was last fetched for the cache, for pages that couldn't be stored. */
const attempts = new Map<string, Date>()
/** Tabs whose page came from the cache, and when that copy was made. */
const servedFromCache = new Map<string, string>()

// ---- pages ----

const pageRules: SerwistPlugin = {
  cacheKeyWillBeUsed: async ({ request }) => pageKey(request.url),
  requestWillFetch: async ({ request, state }) => {
    if (state) state.generation = generation
    return request
  },
  cacheWillUpdate: async ({ request, response, state }) => {
    if (!isCacheableResponse(new URL(request.url), self.location.origin, response)) return null
    const html = await response.text()
    if (!isCompletePage(html) || state?.generation !== generation) return null
    const headers = new Headers(response.headers)
    // The body is already decoded
    headers.delete('content-encoding')
    headers.delete('content-length')
    headers.set(CACHED_AT_HEADER, new Date().toISOString())
    headers.set(BUILD_HEADER, BUILD)
    return new Response(html, { status: 200, headers })
  },
  cacheDidUpdate: async ({ state }) => {
    if (state?.generation !== generation) await caches.delete(PAGE_CACHE)
  },
  cachedResponseWillBeUsed: async ({ cachedResponse, event }) => {
    // A page from an older version points at scripts that are gone
    if (!cachedResponse || cachedResponse.headers.get(BUILD_HEADER) !== BUILD) return null
    const client = (event as FetchEvent).resultingClientId
    if (client) servedFromCache.set(client, cachedResponse.headers.get(CACHED_AT_HEADER) ?? '')
    return cachedResponse
  },
}

const expiry = new ExpirationPlugin({ maxEntries: MAX_PAGES, maxAgeSeconds: MAX_PAGE_AGE_SECONDS })
const pageOptions = { cacheName: PAGE_CACHE, plugins: [expiry, pageRules], matchOptions: { ignoreVary: true } }

const pages = new NetworkFirst({ ...pageOptions, networkTimeoutSeconds: NETWORK_TIMEOUT_SECONDS })

/** Fetches a page only to store it. */
class FetchToCache extends Strategy {
  async _handle(request: Request, handler: StrategyHandler) {
    return handler.fetchAndCachePut(request)
  }
}
const savedPages = new FetchToCache(pageOptions)

async function savePage(href: string, event: ExtendableEvent) {
  attempts.set(pageKey(href), new Date())
  // A plain fetch, as HTML: never the RSC payload, and a redirect to /login stays a redirect
  const request = new Request(href, { headers: { accept: 'text/html' }, redirect: 'manual', cache: 'no-store' })
  const [response, done] = savedPages.handleAll({ request, event })
  await response
  await done
}

/**
 * In-app navigation never requests a page's HTML, so without this only the first
 * page opened would work offline.
 */
async function warm(href: string, event: ExtendableEvent) {
  const url = new URL(href)
  if (url.origin !== self.location.origin || !isCacheablePath(url.pathname)) return
  const key = pageKey(href)
  const cached = await (await caches.open(PAGE_CACHE)).match(key, { ignoreVary: true })
  const isCurrent = cached?.headers.get(BUILD_HEADER) === BUILD
  const last = isCurrent ? parseCachedAt(cached?.headers.get(CACHED_AT_HEADER)) : null
  if (!isWarmDue(last, new Date()) || !isWarmDue(attempts.get(key) ?? null, new Date())) return
  await savePage(key, event)
}

/** Fetches saved pages again. Each old copy goes first, so one that can't be replaced is gone. */
async function refreshPages(event: ExtendableEvent, needsRefresh: (page: Response) => boolean) {
  const started = generation
  const cache = await caches.open(PAGE_CACHE)
  const stale: string[] = []
  for (const request of await cache.keys()) {
    const page = await cache.match(request, { ignoreVary: true })
    if (page && needsRefresh(page)) stale.push(request.url)
  }
  await Promise.all(stale.map(url => cache.delete(url, { ignoreVary: true })))
  const next = async (): Promise<void> => {
    const url = stale.shift()
    if (!url || generation !== started) return
    await savePage(url, event).catch(() => {})
    return next()
  }
  await Promise.all([next(), next(), next()])
}

async function purge() {
  generation++
  attempts.clear()
  servedFromCache.clear()
  await expiry.deleteCacheAndMetadata()
  await Promise.all([caches.delete(PAGE_CACHE), caches.delete(ASSET_CACHE)])
}

// ---- offline page ----

/** Holds no user data, so it survives a purge. Rendered in the locale of the cookie. */
async function saveOfflinePage() {
  const response = await fetch(OFFLINE_URL, { cache: 'no-store' })
  if (!response.ok || response.redirected) throw new Error('Could not save the offline page')
  const html = await response.text()
  const locale = /<html[^>]* lang="([^"]+)"/.exec(html)?.[1] ?? ''
  await (await caches.open(OFFLINE_CACHE)).put(
    OFFLINE_URL,
    new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', [LOCALE_HEADER]: locale } }),
  )
}

const readOfflinePage = async () => (await caches.open(OFFLINE_CACHE)).match(OFFLINE_URL)

/** Brings the saved copies in line with the current version and language. */
let syncing: Promise<void> | null = null
async function sync(locale: string, event: ExtendableEvent) {
  const offlinePage = await readOfflinePage()
  const localeChanged = offlinePage?.headers.get(LOCALE_HEADER) !== locale
  if (localeChanged) await saveOfflinePage().catch(() => {})
  await refreshPages(event, page => localeChanged || page.headers.get(BUILD_HEADER) !== BUILD)
}

// ---- wiring ----

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: { cleanupOutdatedCaches: true },
  // The page offers a reload after an update (UpdateToast) instead of changing under you
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      // Hashed file names: a new version has a new URL
      matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/_next/static/'),
      handler: new CacheFirst({
        cacheName: ASSET_CACHE,
        plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 60 })],
      }),
    },
  ],
})

// The logo goes through the image optimiser; offline, the original file stands in
serwist.registerCapture(
  ({ sameOrigin, url }) => sameOrigin && url.pathname === '/_next/image' && url.searchParams.get('url') === '/logo.png',
  async ({ request }) => {
    try {
      return await fetch(request)
    } catch {
      return (await serwist.matchPrecache('/logo.png')) ?? Response.error()
    }
  },
)

serwist.registerCapture(
  ({ request }) => request.mode === 'navigate',
  async ({ request, event, url }) => {
    if (url.pathname === '/login') event.waitUntil(purge())
    try {
      return isCacheablePath(url.pathname) ? await pages.handle({ request, event }) : await fetch(request)
    } catch {
      return (await readOfflinePage()) ?? Response.error()
    }
  },
)

serwist.addEventListeners()

self.addEventListener('install', event => event.waitUntil(saveOfflinePage()))

self.addEventListener('message', event => {
  const message = event.data as WorkerMessage | undefined
  const reply = (value: unknown) => event.ports[0]?.postMessage(value)
  switch (message?.type) {
    case 'WARM':
      event.waitUntil(warm(message.url, event).catch(() => {}))
      break
    case 'SYNC':
      syncing ??= sync(message.locale, event).finally(() => { syncing = null })
      event.waitUntil(syncing)
      break
    case 'PURGE':
      event.waitUntil(purge().finally(() => reply(true)))
      break
    case 'HOW_SERVED':
      reply(servedFromCache.get((event.source as Client | null)?.id ?? '') ?? null)
      break
    case 'BUILD':
      reply(BUILD)
      break
  }
})
