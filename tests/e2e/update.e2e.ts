import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BASE, Phone, SUPABASE_PORT, Server, sleep } from './support/app'
import { startSupabase } from './support/supabase'

const server = new Server()
let supabase: Awaited<ReturnType<typeof startSupabase>>
let phone: Phone

beforeEach(async () => {
  await server.start('v1')
  supabase = await startSupabase(SUPABASE_PORT)
  phone = new Phone()
  await phone.open()
  await phone.signIn()
  await phone.waitForSaved('/dashboard')
  await phone.visit('/transactions')
  await phone.visit('/budgets')
})
afterEach(async () => {
  await phone.discard()
  await supabase.stop()
})
afterAll(() => server.stop())

const lookForUpdate = () => phone.page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update() })
const builds = async () => Object.fromEntries(Object.entries(await phone.saved()).map(([path, page]) => [path, page.build]))
const toast = () => phone.page.getByText('Norte was updated.')

describe('a new version', () => {
  it('offers a reload, and fetches every saved page again', async () => {
    expect(await builds()).toEqual({ '/dashboard': 'v1', '/transactions': 'v1', '/budgets': 'v1' })
    await server.start('v2')
    await lookForUpdate()
    await toast().waitFor()
    // Nothing swaps by itself
    expect(new URL(phone.page.url()).pathname).toBe('/budgets')
    await expect.poll(builds, { timeout: 15_000 }).toEqual({ '/dashboard': 'v2', '/transactions': 'v2', '/budgets': 'v2' })

    await phone.page.getByRole('button', { name: 'Reload' }).click()
    await phone.page.waitForLoadState('load')
    await toast().waitFor({ state: 'detached' })

    // Every script the saved page points at is on the phone
    const missing = await phone.page.evaluate(async () => {
      const html = await (await (await caches.open('norte-pages')).match('/transactions', { ignoreVary: true }))!.text()
      const files = new Set([...html.matchAll(/\/_next\/static\/[^"\\]+?\.(?:js|css)/g)].map(match => match[0]))
      const absent: string[] = []
      for (const file of files) if (!(await caches.match(file, { ignoreSearch: true }))) absent.push(file)
      return files.size ? absent : ['no scripts found']
    })
    expect(missing).toEqual([])
    await server.stop()
    await phone.page.goto(`${BASE}/transactions`)
    await phone.banner().waitFor()
    await phone.page.getByText('Private Shop 1').filter({ visible: true }).first().waitFor()
  })

  it('removes a saved page it cannot fetch again', async () => {
    await server.start('v2')
    await phone.context.route(url => url.pathname === '/transactions', route => route.abort())
    await lookForUpdate()
    await expect.poll(builds, { timeout: 15_000 }).toEqual({ '/dashboard': 'v2', '/budgets': 'v2' })
    await phone.context.unrouteAll({ behavior: 'ignoreErrors' })
    await phone.context.setOffline(true)
    await phone.page.goto(`${BASE}/transactions`)
    await phone.offlinePage().waitFor()
  })

  it('never shows an old copy if the connection drops right after the update', async () => {
    await server.start('v2')
    await phone.context.route(url => ['/transactions', '/dashboard', '/budgets'].includes(url.pathname), route => route.abort())
    await lookForUpdate()
    await expect.poll(() => phone.saved(), { timeout: 15_000 }).toEqual({})
  })

  it('says nothing when the app is opened after the update', async () => {
    await phone.close()
    await server.start('v2')
    await phone.open()
    await phone.page.goto(`${BASE}/dashboard`)
    await expect.poll(builds, { timeout: 15_000 }).toMatchObject({ '/dashboard': 'v2', '/transactions': 'v2' })
    await sleep(1000)
    expect(await toast().count()).toBe(0)
  })
})

describe('signing out from a page older than the server', () => {
  it('says it did not work and offers a reload, after which it does', async () => {
    await server.start('v2')
    await phone.tapSignOut()
    await phone.page.getByText("Couldn't sign out").waitFor()
    expect(await phone.saved()).toEqual({})
    await phone.page.locator('[role=status] button', { hasText: 'Reload' }).last().click()
    await phone.page.waitForLoadState('load')
    await phone.tapSignOut()
    await phone.page.waitForURL('**/login')
  })
})
