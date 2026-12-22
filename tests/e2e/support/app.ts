import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium, type BrowserContext, type Page } from 'playwright'

export const VERSIONS = ['v1', 'v2'] as const
export type Version = (typeof VERSIONS)[number]
export const buildDir = (version: Version) => `.next-e2e-${version}`

const PORT = 3123
export const SUPABASE_PORT = 54329
export const BASE = `http://localhost:${PORT}`
export const ENV = {
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test',
  NEXT_PUBLIC_APP_URL: BASE,
}

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** `next start` for one of the two builds. The build is moved to .next while it runs. */
export class Server {
  private child: ChildProcess | null = null
  private version: Version | null = null

  async start(version: Version) {
    await this.stop()
    // A server that was shutting down can have written a few last files there
    rmSync('.next', { recursive: true, force: true })
    renameSync(buildDir(version), '.next')
    this.version = version
    this.child = spawn('npx', ['next', 'start', '-p', String(PORT)], { detached: true, stdio: 'ignore', env: { ...process.env, ...ENV, NODE_ENV: 'production' } })
    for (let i = 0; i < 100; i++) {
      if (await fetch(`${BASE}/sw.js`).then(r => r.ok, () => false)) return
      await sleep(200)
    }
    throw new Error('The app did not start')
  }

  async stop() {
    if (this.child) {
      const gone = new Promise(resolve => this.child!.once('exit', resolve))
      // Not a polite stop: Next.js would go on answering on open connections
      try { process.kill(-this.child.pid!, 'SIGKILL') } catch {}
      await gone
      this.child = null
      while (await fetch(BASE).then(() => true, () => false)) await sleep(100)
    }
    if (this.version && existsSync('.next')) renameSync('.next', buildDir(this.version))
    this.version = null
  }
}

/** One phone: a browser profile that survives being closed, like the installed app. */
export class Phone {
  context!: BrowserContext
  page!: Page
  private profile = mkdtempSync(path.join(tmpdir(), 'norte-e2e-'))

  /** `installed` opens the app in its own window, as from the home screen. */
  async open({ installed = false } = {}) {
    this.context = await chromium.launchPersistentContext(this.profile, {
      channel: process.env.E2E_CHROME_PATH ? undefined : 'chromium',
      executablePath: process.env.E2E_CHROME_PATH,
      viewport: { width: 390, height: 844 },
      args: installed ? [`--app=${BASE}/dashboard`] : [],
    })
    this.page = this.context.pages()[0] ?? await this.context.newPage()
    this.page.setDefaultTimeout(15_000)
  }
  async close() { await this.context.close() }
  async discard() {
    await this.close().catch(() => {})
    rmSync(this.profile, { recursive: true, force: true })
  }

  async signIn() {
    await this.page.goto(`${BASE}/login`)
    await this.page.fill('#email', 'test@norte.test')
    await this.page.fill('#password', 'not-a-real-password')
    await this.page.click('button[type=submit]')
    await this.page.waitForURL('**/dashboard')
    await this.page.evaluate(async () => { await navigator.serviceWorker.ready })
  }
  tab(path: string) { return this.page.locator(`nav[aria-label="Primary Bottom Navigation"] a[href="${path}"]`) }
  async visit(path: string) {
    await this.tab(path).click()
    await this.page.waitForURL(`**${path}`)
    await this.waitForSaved(path)
  }
  async tapSignOut() {
    await this.page.click('nav[aria-label="Primary Bottom Navigation"] button')
    await this.page.locator('button:visible', { hasText: 'Sign out' }).click()
  }

  /** Saved pages: path with query string → when, and by which version. */
  saved(): Promise<Record<string, { at: string; build: string }>> {
    return this.page.evaluate(async () => {
      if (!(await caches.has('norte-pages'))) return {}
      const cache = await caches.open('norte-pages')
      const entries = await Promise.all((await cache.keys()).map(async request => {
        const headers = (await cache.match(request, { ignoreVary: true }))!.headers
        const { pathname, search } = new URL(request.url)
        return [pathname + search, { at: headers.get('x-norte-cached-at')!, build: headers.get('x-norte-build')! }] as const
      }))
      return Object.fromEntries(entries)
    })
  }
  async waitForSaved(path: string) {
    for (let i = 0; i < 60; i++) {
      if ((await this.saved())[path]) return
      await sleep(200)
    }
    throw new Error(`${path} was never saved: ${JSON.stringify(await this.saved())}`)
  }
  text() { return this.page.evaluate(() => document.body.innerText) }
  offlinePage() { return this.page.getByTestId('offline-page') }
  banner() { return this.page.getByTestId('offline-banner') }
}
