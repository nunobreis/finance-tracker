// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { config } from '@/proxy'

const checksSession = (url: string) => unstable_doesMiddlewareMatch({ config, url, nextConfig: {} })

describe('proxy matcher', () => {
  it.each(['/sw.js', '/manifest.webmanifest', '/offline', '/icon.png', '/apple-icon.png', '/icon-maskable.png', '/splash/iphone-393x852@3x.png', '/favicon.ico'])(
    'leaves %s public', url => expect(checksSession(url)).toBe(false))
  it.each(['/', '/dashboard', '/transactions', '/login', '/offline/x', '/offline-data', '/sw.jsx', '/swXjs', '/x/sw.js', '/manifest.webmanifest/x', '/x/offline'])(
    'still checks the session for %s', url => expect(checksSession(url)).toBe(true))
})
