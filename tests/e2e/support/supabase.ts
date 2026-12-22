import http from 'node:http'

type Row = Record<string, unknown>

const USER = {
  id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated',
  email: 'test@norte.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
}

function seed(): Record<string, Row[]> {
  const today = new Date().toISOString().slice(0, 10)
  const own = { user_id: USER.id, created_at: `${today}T08:00:00Z` }
  const account = { ...own, id: 'a1', name: 'Private Account', institution: 'Revolut', account_type: 'checking', currency: 'EUR', country: 'PT', opening_balance: 1000, is_active: true }
  const category = { ...own, id: 'c1', name: 'Groceries', parent_category_id: null, kind: 'expense', is_system: false, exclude_from_spending: false }
  return {
    accounts: [account],
    categories: [category],
    transactions: [1, 2].map(n => ({
      ...own, id: `t${n}`, account_id: 'a1', occurred_on: today, amount: -10 * n, currency: 'EUR', description: null,
      merchant: `Private Shop ${n}`, category_id: 'c1', is_transfer: false, transfer_pair_id: null, import_batch_id: null,
      external_id: null, source: 'manual', accounts: account, categories: category,
    })),
    budgets: [{ ...own, id: 'b1', category_id: 'c1', period_month: `${today.slice(0, 7)}-01`, amount_eur: 200, rollover: false }],
    recurring_bills: [{ ...own, id: 'r1', name: 'Private Bill', category_id: 'c1', account_id: 'a1', amount: 30, currency: 'EUR', frequency: 'monthly', next_due_on: today, reminder_days_before: 3, is_active: true }],
    holdings: [{ ...own, id: 'h1', account_id: 'a1', symbol: 'VWCE', name: 'Private Fund', asset_type: 'etf', quantity: 2, avg_cost_basis: 100, currency: 'EUR' }],
    category_rules: [{ ...own, id: 'k1', match_text: 'Private Shop', match_key: 'private shop', match_type: 'contains', category_id: 'c1', categories: category }],
    exchange_rates: [{ base_currency: 'GBP', quote_currency: 'EUR', rate: 1.15, rate_date: today, source_date: today }],
  }
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** Just enough of Supabase for the app to sign in, read made-up rows and save changes. */
export async function startSupabase(port: number) {
  const tables = seed()
  const sessions = new Set<string>()
  const writes: string[] = []

  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://localhost')
    const token = (req.headers.authorization ?? '').slice('Bearer '.length)
    const send = (status: number, value?: unknown) => {
      const range = Array.isArray(value) ? { 'content-range': `0-${Math.max(value.length - 1, 0)}/${value.length}` } : {}
      res.writeHead(status, { 'content-type': 'application/json', ...range })
      res.end(value === undefined ? '' : JSON.stringify(value))
    }
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      if (url.pathname === '/auth/v1/token') {
        const expires_at = Math.floor(Date.now() / 1000) + 3600
        const access_token = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: USER.id, exp: expires_at, session_id: String(Math.random()) }), 'sig'].join('.')
        sessions.add(access_token)
        return send(200, { access_token, refresh_token: `r${Math.random()}`, token_type: 'bearer', expires_in: 3600, expires_at, user: USER })
      }
      if (url.pathname === '/auth/v1/user') return sessions.has(token) ? send(200, USER) : send(403, { code: 403, error_code: 'session_not_found', msg: 'No session' })
      if (url.pathname === '/auth/v1/logout') { sessions.delete(token); return send(204) }
      if (!url.pathname.startsWith('/rest/v1/')) return send(404, {})
      if (!sessions.has(token)) return send(401, { message: 'No session' })

      const table = url.pathname.split('/')[3]
      const rows = tables[table] ?? []
      const id = url.searchParams.get('id')?.replace(/^eq\./, '')
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        // Snapshots and rates are saved by simply viewing a page
        if (!['net_worth_snapshots', 'exchange_rates', 'holding_price_history'].includes(table)) writes.push(`${req.method} ${table}`)
        if (req.method === 'PATCH') rows.filter(row => row.id === id).forEach(row => Object.assign(row, JSON.parse(body)))
        return send(200, [])
      }
      const found = id ? rows.filter(row => row.id === id) : rows
      if ((req.headers.accept ?? '').includes('pgrst.object')) {
        return found[0] ? send(200, found[0]) : send(406, { code: 'PGRST116', message: 'No rows' })
      }
      return send(200, found)
    })
  })
  await new Promise<void>(resolve => server.listen(port, resolve))
  return {
    tables,
    /** Changes the app saved, e.g. "PATCH transactions". */
    writes,
    endSessions: () => sessions.clear(),
    stop: () => new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections() }),
  }
}
