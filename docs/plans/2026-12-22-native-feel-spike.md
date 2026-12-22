# Spike & plan — optimistic UI, skeletons, micro-animations & haptics, offline

**Date:** 2026-12-22
**Base:** `main` @ `5c761a9`
**Goal:** make Norte feel like a native app on the iPhone home screen: instant feedback on taps, no blank spinners between screens, subtle motion and haptics, and something useful when there's no signal.

---

## 0. What the spike found (current state)

| Area | Today | Consequence |
|---|---|---|
| Data loading | Every page is an async server component that fetches **all** its data before rendering anything. No `<Suspense>` boundaries anywhere. | A screen is only as fast as its slowest query. |
| Loading UI | All 9 route `loading.tsx` files render `PageLoading` → brand splash on cold start, then a **centred spinner** on every in-app navigation. | Every tab switch blanks the screen. |
| Slow path | `computeNetWorth` (dashboard + net worth) loops over holdings and runs **one price query per holding** (N+1). | Dashboard gets slower as holdings grow. |
| Mutations | 22 server actions across 7 files (excluding auth); all call `revalidatePath`. Clients wait for the round-trip: `CategoryCell` and `MarkPaidButton` use local `pending` / `loading` flags; `AddTransactionDrawer` uses `useActionState` and closes on success. | Every tap waits ~1 server round-trip before anything changes. |
| Optimistic patterns | None use `useOptimistic`. `TransactionTable` already has a hand-rolled one (`transferOverrides` map) for the transfer toggle. | There's a precedent; it should become the standard pattern. |
| Errors | Inline red text per component; no toast primitive in `components/ui`. | Optimistic rollbacks need somewhere to say "that didn't save". |
| Motion | Tailwind transitions + `animate-spin` only; no animation library. `BottomSheet` has drag-to-dismiss, but `animatedClose()` calls `onClose()` immediately, so the **exit animation never shows** (the parent unmounts it). Sheets have no enter animation either. | Sheets pop in and out. |
| Haptics | None. | — |
| PWA / offline | iOS meta tags + splash images only. **No web manifest, no service worker.** Pages are rendered per request behind the auth `proxy.ts`. | Offline, the app shows Safari's "no connection" page. |

Platform facts checked during the spike:

- **iOS haptics:** Safari has never shipped `navigator.vibrate()`. The working technique on iOS 18+ is toggling a hidden `<input type="checkbox" switch>` through its `<label>`, which fires the Taptic Engine. It gives one kind of pulse only (no light/heavy distinction), and WebKit wants it tied to a **user gesture**, so it has to fire *at tap time*, not after an async server response. Android uses `navigator.vibrate()`.
- **Service worker on Next 16:** Turbopack is now the default bundler. Serwist's classic `withSerwist` wrapper hooks into webpack, but Serwist now offers a Turbopack integration (`@serwist/turbopack`) and an external "configurator" build step (Serwist 9.4+) that runs after `next build`. Which one works with this repo's Vercel build is an open validation item (§5).

---

## 1. Recommended order

1. **Skeletons + streaming** — cheapest, biggest perceived-speed win, no behaviour change.
2. **Optimistic UI** (+ toast) — makes every tap instant.
3. **Micro-animations & haptics** — layered on top of 2, because the "moment of feedback" is the optimistic update.
4. **Offline** — the largest piece; phased, and phase O3 depends on 2.

Rough sizing for each phase is at the end (§6).

---

## 2. Skeletons + streaming

### Approach
1. **`components/ui/Skeleton.tsx`**: a primitive (`<Skeleton className="h-4 w-24" />`, plus `SkeletonText` and `SkeletonCircle`) with a soft shimmer, `motion-reduce:animate-none`, and `aria-hidden`. Colours from the existing tokens (`bg-separator`, surface variants).
2. **Per-route skeletons that mirror the real layout** (same heights, so there's no layout shift): `DashboardSkeleton`, `TransactionsSkeleton`, `BudgetsSkeleton`, `AccountsSkeleton`, `NetWorthSkeleton`, `InvestmentsSkeleton`, `BillsSkeleton`, `SettingsSkeleton`. Each `loading.tsx` keeps the **cold-start splash** from `PageLoading`, but on in-app navigation renders the route skeleton instead of the spinner:
   ```tsx
   export default function Loading() { return <PageLoading fallback={<DashboardSkeleton />} /> }
   ```
3. **Stream sections with `<Suspense>`**, starting with the two heaviest screens:
   - Dashboard: hero/wallet card (net worth), Spending card, Recent transactions, Upcoming bills each become an async section component with its own skeleton fallback. The page shell and header render at once.
   - Transactions: summary cards and table as separate boundaries.
   - The rest keep a route-level skeleton only (good enough; revisit if slow).
4. **Fix the N+1 in `computeNetWorth`**: one query for the latest price per holding (`distinct on (holding_id) … order by holding_id, price_date desc`, as an RPC or view) instead of a loop.

### Files
`components/ui/Skeleton.tsx` (new), `components/brand/PageLoading.tsx` (accept `fallback`), `app/(app)/*/loading.tsx` (×9), `app/(app)/dashboard/page.tsx` + new `_components/*Section.tsx`, `app/(app)/transactions/page.tsx`, `lib/net-worth.ts`.

### Done when
- No full-screen spinner on any in-app navigation; the cold-start splash is unchanged.
- No visible layout shift when content replaces a skeleton (Playwright screenshot diff of skeleton vs loaded on dashboard and transactions).
- Dashboard data time measured before/after (log server timings); the N+1 is gone.

---

## 3. Optimistic UI

### Pattern (one way, used everywhere)
React 19 `useOptimistic` + `startTransition(async () => { applyOptimistic(…); const r = await action(…); if (r.error) toast.error(…) })`. The server action's `revalidatePath` delivers the real state with the response, and React drops the optimistic layer automatically. On error the optimistic value is discarded (automatic rollback) and a toast explains it.

- `lib/optimistic.ts`: tiny pure reducers per entity (`applyCategory`, `applyTransferFlag`, `prependTransaction`, `markBillPaid`, …). These are unit-testable in Vitest, which is where the logic lives.
- `components/ui/Toast.tsx` + `ToastProvider` in the app layout: a small queue, auto-dismiss, `role="status"`, optional "Retry". It also replaces the scattered inline error text over time.

### Mutations, by priority

| # | Action | Where | Optimistic behaviour |
|---|---|---|---|
| 1 | `setTransactionCategory` | `CategoryCell` | Chip shows the new category instantly; rule-match hint updates on reconcile. |
| 2 | `setTransactionIsTransfer` | `TransactionTable` | Replace the hand-rolled `transferOverrides` with `useOptimistic`; row flips to "Transfer / Excluded from spend" at once. |
| 3 | `createTransaction` | `AddTransactionDrawer` | Close the sheet on submit; prepend a **pending row** (dimmed, "Saving…" badge) to Recent Transactions / the table; it becomes a normal row on success. Needs a client-generated `id` (UUID) passed to the action, so the server row and the optimistic row are the same row (this also gives offline replay an idempotency key, §5 O3). |
| 4 | `markBillPaid` | `MarkPaidButton` | Button becomes ✓ Paid and the next due date advances instantly. |
| 5 | `upsertBudget` | budgets drawer | Row shows the new amount; progress bar animates to the new %. |
| 6 | `deleteHolding`, `deleteRule`, `addRule`, `updateRuleCategory` | investments / settings | Row is removed or added immediately; restored with a toast on error. |
| — | Import, account delete, password, price refresh | — | **Not optimistic**: long-running, destructive or security-sensitive. Keep explicit progress. |

### Aggregates (decision)
Rows update optimistically. **Totals** (Spent this month, net worth, budget totals) update when the server responds, with a subtle shimmer while pending. Re-deriving them on the client would duplicate server logic such as `exclude_from_spending` and FX conversion. Revisit only if the delay is noticeable.

### Done when
- Each mutation in the table reflects within one frame of the tap (Playwright with network throttled to 3G: assert the UI change before the response arrives).
- Forcing an action error rolls the UI back and shows a toast (tested per action).
- No double rows after `createTransaction` reconciles.

---

## 4. Micro-animations & haptics

### Motion foundations
- **Tokens** in `app/globals.css`: `--ease-out-quart`, `--ease-spring`, `--dur-fast: 120ms`, `--dur-base: 200ms`, `--dur-slow: 320ms`. Everything under `prefers-reduced-motion` collapses to opacity-only or instant.
- **CSS first.** Most of the list below is transitions and keyframes. Add the `motion` library only if the list insert/remove animations (pending rows appearing, deleted rows collapsing) aren't achievable cleanly with CSS. Decide after building #3 below; budget ~bundle cost check.

### Animation list (in order)
1. **BottomSheet enter/exit.** Slide up and fade the backdrop on open. Fix exit: keep the sheet mounted until its exit transition ends (an internal `closing` state; `onClose` is called after `transitionend`, or immediately under reduced motion). Applies to every sheet.
2. **Press feedback** on buttons, chips, tab bar items and quick actions: `active:scale-[0.97]` with fast ease-out.
3. **Row insert/remove** for optimistic rows: height + opacity in; collapse out.
4. **Number transitions** on balances and totals (net worth, Spent): a short count-up/down when the value changes after reconcile.
5. **Success moments**: ✓ draws on Mark paid and Save transaction; the category chip pops when it changes.
6. **Skeleton → content cross-fade** (pairs with §2).
7. *(Spike)* **Route transitions** via the View Transitions API: a subtle cross-fade between tabs. Next 16 has view-transition support behind a flag; validate it on iOS Safari in standalone mode before committing (§5).

### Haptics
- `lib/haptics.ts`: `haptic('tap' | 'success' | 'warning')`.
  - Android: `navigator.vibrate` with short patterns (10ms tap; 10-40-10 success).
  - iOS: hidden `<label><input type="checkbox" switch></label>` mounted once in the layout and clicked programmatically. A single pulse; "success" = two pulses ~80ms apart.
  - Everything else: no-op.
- **Fire at tap time**, inside the same handler that applies the optimistic update (WebKit requires user activation). Do **not** fire on async success or failure; errors get a visual shake plus the toast instead.
- Where: transfer toggle, category set, Mark paid, Save transaction, sheet dismissed by swipe (as the 30% threshold is crossed), tab bar change.
- **Setting:** add "Haptics" (on by default) to Settings and store it in user settings. Independent of reduced motion.

### Done when
- Reduced motion: every animation degrades (checked with emulated `prefers-reduced-motion`).
- Haptics fire on a real iPhone (home-screen app) and Android for each listed event, and not when the setting is off.
- Sheets visibly animate in and out on mobile and desktop.

---

## 5. Offline support (phased)

### O1 — Installable + offline fallback (small)
- `app/manifest.ts`: name, icons (existing `icon.png` / `apple-icon.png`), `display: standalone`, theme/background `#0D1525`.
- Service worker via **Serwist** (`app/sw.ts`): precache build assets; navigations **network-first** with a branded `/offline` fallback page ("You're offline — Norte will reconnect automatically").
- Register in production only; never cache in `next dev`.

### O2 — Read-only offline of what you last saw (medium) — *recommended target*
- Runtime-cache **navigation HTML and RSC payloads** for the app routes: NetworkFirst with ~3s timeout → cached. Last-viewed dashboard, transactions, budgets and accounts then open offline.
- An **offline banner** ("Offline · showing data from 14:32"), with a timestamp stamped into the cached response or recorded on fetch. Mutating controls are disabled while offline, until O3.
- **Privacy & correctness:**
  - Cache only `200` responses (never redirects to `/login`, never `/auth/*`, never server-action POSTs).
  - **Purge all runtime caches on sign-out** (message from the `signOut` action → SW).
  - Key cache entries correctly for RSC (`RSC` header / `_rsc` param variants) so HTML and RSC payloads don't overwrite each other.
  - Call `navigator.storage.persist()` and verify on iOS how long a home-screen app's caches survive.
- Supabase stays server-side; no client DB.

### O3 — Offline writes (large, optional)
- An **outbox in IndexedDB** for the low-risk mutations: `createTransaction`, `setTransactionCategory`, `setTransactionIsTransfer`, `markBillPaid`. Optimistic rows show "Will sync".
- **Replay** on `online` and on app open. Background Sync isn't reliable on iOS, so don't depend on it.
- **Idempotency:** client UUID per created row (from §3) and last-write-wins for edits; actions must accept the client id and `upsert`.
- **Conflicts** (row deleted on another device, batch undone) surface as a toast, and the item is dropped from the outbox.
- Only worth doing if adding transactions offline is a real need. Most data arrives via CSV import, which needs a connection anyway.

### Validation spike items (do these first, ~half a day)
1. Serwist on this repo: `@serwist/turbopack` vs the configurator mode, `next build` locally **and on Vercel**, SW served at `/sw.js` with the right scope and headers.
2. RSC caching: navigate online → go offline → client-side nav and hard reload both render the cached page.
3. Sign-out purge works; nothing cached for a signed-out session.
4. iOS home-screen app: SW installs, offline page appears, caches survive an app restart.

---

## 6. Sizing (rough) and sequencing

| Phase | Size | Depends on |
|---|---|---|
| 2 Skeletons + streaming + N+1 fix | M (1–2 days) | — |
| 3 Optimistic UI + Toast | M (2–3 days) | — |
| 4 Motion + haptics | M (2 days) | 3 (rows/moments to animate) |
| 5 O1 Installable + fallback | S (½–1 day, after validation) | — |
| 5 O2 Read-only offline | M (2–3 days) | O1 |
| 5 O3 Offline writes | L (3–5 days) | 3, O2 |

Suggested PRs: `feat/skeletons` → `feat/optimistic-ui` → `feat/motion-haptics` → `feat/pwa-offline` (O1+O2). O3 is a separate decision.

---

## 7. Decisions needed from Nuno

1. **Offline scope:** stop at O2 (read-only, last-seen data) or include O3 (offline add/edit)?
2. **Animation library:** CSS-only to start (recommended), or adopt `motion` up front?
3. **Haptics default:** on by default with a Settings toggle (recommended)?
4. **Totals during optimistic updates:** update on server response with a shimmer (recommended), or recompute client-side?
5. **Route transitions:** worth the experimental flag, or skip for now?
