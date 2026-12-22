import createNextIntlPlugin from 'next-intl/plugin'
import { withSerwist } from '@serwist/turbopack'
import type { NextConfig } from 'next'

const withNextIntl = createNextIntlPlugin('./i18n/request.ts')

// Tells the page and the service worker which version they are. Kept in process.env
// so the build's worker processes, which load this file again, get the same value.
process.env.NORTE_BUILD_ID ??=
  process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36)

const nextConfig: NextConfig = {
  env: { NORTE_BUILD_ID: process.env.NORTE_BUILD_ID },
  // `experimental.useOffline` stays off: it replays server actions on reconnect, and
  // holds back the full page loads that let the service worker answer offline.
  headers: async () => [
    { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  ],
}

export default withNextIntl(withSerwist(nextConfig))
