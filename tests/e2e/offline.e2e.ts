import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { BASE, Phone, SUPABASE_PORT, Server, sleep } from './support/app'
import { startSupabase } from './support/supabase'

const server = new Server()
let supabase: Awaited<ReturnType<typeof startSupabase>>
let phone: Phone

beforeAll(() => server.start('v1'))
afterAll(() => server.stop())
beforeEach(async () => {
  supabase = await startSupabase(SUPABASE_PORT)
  phone = new Phone()
  await phone.open()
  await phone.signIn()
  await phone.waitForSaved('/dashboard')
})
afterEach(async () => {
  await phone.discard()
  await supabase.stop()
})

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

async function expectSaved(content: string) {
  await phone.banner().waitFor()
  await phone.page.getByText(content).filter({ visible: true }).first().waitFor()
  expect(await phone.offlinePage().count()).toBe(0)
}

describe('what is saved', () => {
  it('saves pages reached by tapping, as HTML, by full URL, and nothing else', async () => {
    await phone.visit('/transactions')
    await phone.page.goto(`${BASE}/transactions?q=shop`)
    await phone.waitForSaved('/transactions?q=shop')
    expect(Object.keys(await phone.saved()).sort()).toEqual(['/dashboard', '/transactions', '/transactions?q=shop'])

    const all = await phone.page.evaluate(async () => {
      const found: Array<{ url: string; type: string }> = []
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        for (const request of await cache.keys()) {
          found.push({ url: request.url, type: (await cache.match(request, { ignoreVary: true }))!.headers.get('content-type') ?? '' })
        }
      }
      return found
    })
    expect(all.filter(x => /_rsc|\/login|\/auth/.test(x.url) || x.type.includes('x-component'))).toEqual([])
  })

  it('fetches a page for saving at most once in 5 minutes', async () => {
    let fetches = 0
    await phone.context.route(url => url.pathname === '/transactions', route => {
      if (route.request().serviceWorker() && !route.request().headers().rsc) fetches++
      return route.continue()
    })
    await phone.visit('/transactions')
    const first = (await phone.saved())['/transactions']
    for (const path of ['/dashboard', '/transactions', '/dashboard', '/transactions']) {
      await phone.tab(path).click()
      await phone.page.waitForURL(`**${path}`)
      await sleep(2500)
    }
    expect((await phone.saved())['/transactions']).toEqual(first)
    expect(fetches).toBe(1)
  })

  it('saves nothing in the background when the phone is saving data', async () => {
    await phone.context.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
    await phone.page.reload()
    await phone.tab('/budgets').click()
    await phone.page.waitForURL('**/budgets')
    await sleep(4000)
    expect(Object.keys(await phone.saved())).toEqual(['/dashboard'])
  })

  it('keeps at most 30 pages', async () => {
    await phone.page.evaluate(() => {
      for (let i = 0; i < 34; i++) navigator.serviceWorker.controller!.postMessage({ type: 'WARM', url: `${location.origin}/budgets?n=${i}` })
    })
    await phone.waitForSaved('/budgets?n=33')
    await sleep(4000)
    const count = Object.keys(await phone.saved()).length
    expect(count).toBeGreaterThan(20)
    expect(count).toBeLessThanOrEqual(30)
  })
})

// setOffline cuts the browser off; stopping the server also proves nothing slips past it
describe.each(['airplane mode', 'server gone'])('offline: %s', how => {
  const cut = () => (how === 'airplane mode' ? phone.context.setOffline(true) : server.stop())
  afterEach(async () => { if (how === 'server gone') await server.start('v1') })

  it('taps, back and reload show the saved page or the offline page', async () => {
    await phone.visit('/transactions')
    await cut()

    await phone.tab('/dashboard').click()
    await phone.page.waitForURL('**/dashboard')
    await expectSaved('Private Shop 1')
    const { at } = (await phone.saved())['/dashboard']
    expect(await phone.banner().innerText()).toBe(`Offline · showing data from ${time(at)}`)

    await phone.tab('/transactions').click()
    await phone.page.waitForURL('**/transactions')
    await expectSaved('Private Shop 1')

    await phone.tab('/investments').click()
    await phone.offlinePage().waitFor()
    expect(await phone.text()).toContain("You're offline")
    expect(await phone.page.locator('img[alt="Norte"]').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)

    await phone.page.goBack()
    await expectSaved('Private Shop 1')
    await phone.page.reload()
    await expectSaved('Private Shop 1')
    await phone.page.goto(`${BASE}/settings`)
    await phone.offlinePage().waitFor()
  })
})

describe('offline: cold start', () => {
  afterEach(() => server.start('v1'))

  it('opens the installed app on the saved dashboard', async () => {
    await phone.close()
    await server.stop()
    await phone.open({ installed: true })
    await expectSaved('Private Shop 1')
    expect(await phone.page.evaluate(() => matchMedia('(display-mode: standalone)').matches)).toBe(true)
  })
})

describe('slow connection', () => {
  it('shows the saved page after about 3 seconds, then refreshes it', async () => {
    await phone.visit('/transactions')
    let slow = true
    await phone.context.route(url => url.pathname === '/transactions', async route => {
      if (slow && !route.request().headers().rsc) await sleep(8000)
      await route.continue().catch(() => {})
    })
    supabase.tables.transactions[0].merchant = 'Newer Shop'
    const started = Date.now()
    await phone.page.goto(`${BASE}/transactions`, { waitUntil: 'commit' })
    const waited = Date.now() - started
    expect(waited).toBeGreaterThan(2500)
    expect(waited).toBeLessThan(6000)
    slow = false
    // The server does answer, so the saved copy is replaced and the banner goes
    await phone.page.getByText('Newer Shop').filter({ visible: true }).first().waitFor()
    await phone.banner().waitFor({ state: 'detached' })
  })
})

describe('signing out', () => {
  const nothingLeft = async () => {
    expect(await phone.saved()).toEqual({})
    await phone.context.setOffline(true)
    for (const path of ['/dashboard', '/transactions', '/budgets', '/login']) {
      await phone.page.goto(`${BASE}${path}`)
      await phone.offlinePage().waitFor()
      expect(await phone.text()).not.toContain('Private')
    }
  }

  it('removes every saved page, even one still being fetched', async () => {
    await phone.visit('/transactions')
    let answered = false
    await phone.context.route(url => url.pathname === '/budgets', async route => {
      const response = await route.fetch()
      await sleep(3000)
      answered = true
      await route.fulfill({ response }).catch(() => {})
    })
    await phone.page.evaluate(() => navigator.serviceWorker.controller!.postMessage({ type: 'WARM', url: `${location.origin}/budgets` }))
    await sleep(300)
    await phone.tapSignOut()
    await phone.page.waitForURL('**/login')
    await sleep(4000)
    expect(answered).toBe(true)
    // The interception fetches from this process, which is never offline
    await phone.context.unrouteAll({ behavior: 'ignoreErrors' })
    await phone.context.setOffline(true)
    await phone.page.goBack()
    await sleep(1500)
    expect(await phone.text()).not.toContain('Private')
    // Back online, the offline page retries by itself and lands on sign-in
    await phone.context.setOffline(false)
    await phone.page.waitForURL('**/login')
    await phone.page.locator('#email').waitFor()
    await nothingLeft()
  })

  it('also clears when the session ended elsewhere', async () => {
    supabase.endSessions()
    await phone.page.goto(`${BASE}/dashboard`)
    await phone.page.waitForURL('**/login')
    await expect.poll(() => phone.saved()).toEqual({})
    await nothingLeft()
  })

  it('offline, removes saved pages and says the session is still open', async () => {
    await phone.context.setOffline(true)
    await phone.banner().waitFor()
    await phone.tapSignOut()
    await phone.page.getByText("You're still signed in").waitFor()
    expect(await phone.saved()).toEqual({})
  })
})

describe('changes while offline', () => {
  it('blocks them with a hint, then allows them and refreshes once back online', async () => {
    await phone.visit('/transactions')
    const { page } = phone
    const toggle = page.getByRole('button', { name: 'Mark as transfer' }).filter({ visible: true }).first()
    const add = page.getByRole('button', { name: 'Add transaction' }).filter({ visible: true }).first()
    const category = page.getByRole('button', { name: /Groceries/ }).filter({ visible: true }).first()
    await phone.context.setOffline(true)
    await phone.banner().waitFor()

    const before = await page.locator('main').innerText()
    for (const control of [toggle, add, category]) {
      expect(await control.getAttribute('aria-disabled')).toBe('true')
      await control.click({ force: true })
      await page.getByText('changes are disabled').waitFor()
    }
    expect(await page.getByRole('dialog').count()).toBe(0)
    expect(await page.locator('main').innerText()).toBe(before)
    expect(supabase.writes).toEqual([])

    supabase.tables.transactions[1].merchant = 'Changed Elsewhere'
    await phone.context.setOffline(false)
    await phone.banner().waitFor({ state: 'detached' })
    await page.getByText('Changed Elsewhere').filter({ visible: true }).first().waitFor()
    expect(await toggle.getAttribute('aria-disabled')).toBeNull()
    await toggle.click()
    await expect.poll(() => supabase.writes).toContain('PATCH transactions')
  })

  it.each([
    ['/recurring-bills', ['Mark paid', 'Add bill', 'Edit bill']],
    ['/budgets', ['Add budget', 'Edit budget']],
    ['/investments', ['Add holding', 'Delete holding', 'Edit holding']],
    ['/accounts', ['Add account', 'Delete account']],
    ['/settings', ['^Delete$', 'Re-run all', 'Save', 'Update password']],
    ['/dashboard', ['Add']],
  ])('dims every changing control on %s', async (path, names) => {
    const { page } = phone
    await page.goto(`${BASE}${path}`)
    await phone.context.setOffline(true)
    await phone.banner().waitFor()
    for (const name of names) {
      const controls = await page.locator('main').getByRole('button', { name: new RegExp(name, 'i') }).filter({ visible: true }).all()
      expect(controls.length, `${name} on ${path}`).toBeGreaterThan(0)
      for (const control of controls) {
        expect(await control.getAttribute('aria-disabled'), `${name} on ${path}`).toBe('true')
        await control.click({ force: true })
      }
    }
    await page.getByText('changes are disabled').waitFor()
    expect(await page.getByRole('dialog').count()).toBe(0)
    expect(supabase.writes).toEqual([])
  })

  it('keeps an open form when the signal drops', async () => {
    const { page } = phone
    await page.goto(`${BASE}/accounts`)
    await page.getByRole('button', { name: 'Add account' }).filter({ visible: true }).first().click()
    await page.fill('input[name=name]', 'Half-typed')
    await phone.context.setOffline(true)
    await phone.banner().waitFor({ state: 'attached' })
    await page.press('input[name=name]', 'Enter')
    await page.getByText('changes are disabled').waitFor()
    expect(await page.inputValue('input[name=name]')).toBe('Half-typed')
    expect(supabase.writes).toEqual([])
  })
})

describe('the offline page', () => {
  it('opens the page by itself once the connection returns', async () => {
    await phone.context.setOffline(true)
    await phone.page.goto(`${BASE}/budgets`)
    await phone.offlinePage().waitFor()
    await phone.page.getByRole('button', { name: 'Try again' }).click()
    await phone.offlinePage().waitFor()
    await phone.context.setOffline(false)
    await phone.offlinePage().waitFor({ state: 'detached' })
    await phone.page.getByRole('heading', { name: 'Budgets' }).filter({ visible: true }).first().waitFor()
  })
})

describe('language', () => {
  it('shows the offline page and banner in Portuguese after switching', async () => {
    await phone.context.addCookies([{ name: 'locale', value: 'pt-PT', url: BASE }])
    await phone.page.goto(`${BASE}/dashboard`)
    await expect.poll(() => phone.page.evaluate(async () =>
      (await (await caches.open('norte-offline')).match('/offline'))?.headers.get('x-norte-locale'))).toBe('pt-PT')
    await phone.waitForSaved('/dashboard')
    await phone.context.setOffline(true)
    await phone.page.goto(`${BASE}/dashboard`)
    await phone.banner().waitFor()
    expect(await phone.banner().innerText()).toMatch(/^Sem ligação · dados de \d\d:\d\d$/)
    await phone.page.goto(`${BASE}/settings`)
    await phone.offlinePage().waitFor()
    expect(await phone.text()).toContain('Está sem ligação')
  })
})
