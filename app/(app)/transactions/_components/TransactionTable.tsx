'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { useOfflineGate } from '@/components/pwa/ConnectivityProvider'
import { useTranslations } from 'next-intl'
import { ArrowLeftRight, Loader2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Button } from '@/components/ui/Button'
import { TransactionRow, resolveCategoryVisual } from '@/components/ui/TransactionRow'
import { CategoryCell } from './CategoryCell'
import { createCategoryRule, deleteImportBatch, setTransactionCategory, setTransactionIsTransfer } from './actions'
import type { SetCategoryResult } from './actions'
import type { Transaction, Account, Category, CategoryRule } from '@/types/database'
import { formatDate, formatMoney, shouldShowDescription } from '@/lib/utils'
import { findMatchingRule, matchTarget } from '@/lib/category-rules'
import { getCategoryDisplayName } from '@/lib/categories-utils'
import { useToast } from '@/components/ui/Toast'
import { useOptimisticStore } from '@/components/optimistic/OptimisticProvider'
import { runAction } from '@/lib/run-action'
import { useOptimisticChanges } from '@/lib/use-optimistic-changes'
import { applyTransactionPatch, matchesFilters, mergePending, type ListFilters } from '@/lib/optimistic'
import { HapticTap } from '@/components/haptics/HapticTap'
import { haptic } from '@/lib/haptics'

type TxWithRelations = Transaction & {
  accounts: Pick<Account, 'name'> | null
  categories: Pick<Category, 'id' | 'name' | 'kind' | 'irs_deduction' | 'income_type'> | null
}

type Prompt = {
  txId: string
  matchText: string
  matchKey: string
  categoryId: string
  categoryName: string
  matchCount: number
  existingRule: boolean
}

type LatestBatch = {
  id: string
  filename: string | null
  row_count: number | null
}

type Props = {
  transactions: TxWithRelations[]
  categories: Pick<Category, 'id' | 'name' | 'kind' | 'irs_deduction' | 'income_type'>[]
  categoryRules: CategoryRule[]
  hasRules: boolean
  reportingCurrency: string
  gbpToEurRate: number
  locale: string
  latestBatch: LatestBatch | null
  /** Status from an external bulk re-run (owned by TransactionSection) */
  externalBulkStatus?: { type: 'success' | 'error'; text: string } | null
  onClearExternalBulkStatus?: () => void
  /** Used to place rows that are still saving */
  filters?: ListFilters
  accounts?: Pick<Account, 'id' | 'name'>[]
}

/** Compute the IRS / Rule Status cell content for a transaction */
function computeIrsRuleStatus(
  tx: TxWithRelations,
  effectiveCategoryId: string | null,
  categories: Pick<Category, 'id' | 'name' | 'kind' | 'irs_deduction' | 'income_type'>[],
  rules: CategoryRule[],
  tTx: ReturnType<typeof useTranslations>,
  tCat: ReturnType<typeof useTranslations>,
): string {
  if (tx.is_transfer) {
    return tTx('ruleStatus.transferExcluded')
  }

  const matchedRule = findMatchingRule(tx, rules)
  if (matchedRule && matchedRule.category_id === effectiveCategoryId) {
    return tTx('ruleStatus.autoRule', { matchText: matchedRule.match_text })
  }

  const category = effectiveCategoryId
    ? categories.find(c => c.id === effectiveCategoryId)
    : null

  if (!category) return '—'

  // IRS deduction
  const irsDeduction = (tx.irs_deduction_override ?? category.irs_deduction) as string | null | undefined
  if (irsDeduction && irsDeduction !== 'none') {
    // Map dotted key e.g. "iva_sector.restaurants" → nested lookup
    const parts = irsDeduction.split('.')
    try {
      if (parts.length === 2) {
        return tCat(`irsDeductionOptions.${parts[0]}.${parts[1]}`)
      }
      return tCat(`irsDeductionOptions.${irsDeduction}`)
    } catch {
      return irsDeduction
    }
  }

  // Income type
  const incomeType = category.income_type as string | null | undefined
  if (incomeType) {
    try {
      return tCat(`incomeTypeOptions.${incomeType}`)
    } catch {
      return incomeType
    }
  }

  return '—'
}

export function TransactionTable({
  transactions,
  categories,
  categoryRules,
  hasRules: _hasRules,
  reportingCurrency,
  gbpToEurRate,
  locale,
  latestBatch,
  externalBulkStatus,
  onClearExternalBulkStatus,
  filters = {},
  accounts = [],
}: Props) {
  const tTx = useTranslations('Transactions')
  const tCR = useTranslations('CategoryRules')
  const tCat = useTranslations('Categories')
  const tCommon = useTranslations('Common')
  const tToast = useTranslations('Toast')
  const toast = useToast()
  const gate = useOfflineGate()
  const { transactions: pendingRows, markTotalsPending } = useOptimisticStore()

  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [rulePending, startRuleTransition] = useTransition()
  const [batchConfirm, setBatchConfirm] = useState(false)
  const [batchPending, startBatchTransition] = useTransition()
  const [patchedRows, addPatch] = useOptimisticChanges(transactions, applyTransactionPatch<TxWithRelations>)
  const rows = mergePending(
    patchedRows,
    pendingRows
      .filter(p => matchesFilters(p, filters))
      .map(p => ({ ...p, accounts: accounts.find(a => a.id === p.account_id) ?? null, categories: null })),
  )
  const pendingIds = new Set(pendingRows.map(p => p.id))
  const isSaving = (id: string) => pendingIds.has(id) && !transactions.some(t => t.id === id)

  useEffect(() => {
    if (!statusMessage) return
    const id = setTimeout(() => setStatusMessage(null), 4000)
    return () => clearTimeout(id)
  }, [statusMessage])

  useEffect(() => {
    if (!externalBulkStatus) return
    const id = setTimeout(() => onClearExternalBulkStatus?.(), 4000)
    return () => clearTimeout(id)
  }, [externalBulkStatus, onClearExternalBulkStatus])

  function handleSaved(txId: string, newCategoryId: string | null, result: SetCategoryResult) {
    if (!newCategoryId || !result.matchText) {
      setPrompt(null)
      return
    }
    const foundCat = categories.find(c => c.id === newCategoryId)
    const catName = foundCat ? getCategoryDisplayName(foundCat, tCat) : ''
    setPrompt({
      txId,
      matchText: result.matchText,
      matchKey: result.matchKey,
      categoryId: newCategoryId,
      categoryName: catName,
      matchCount: result.matchCount,
      existingRule: result.existingRule,
    })
  }

  function handleCreateRule() {
    if (!prompt) return
    startRuleTransition(async () => {
      const result = await createCategoryRule(
        prompt.matchText,
        prompt.matchKey,
        'equals',
        prompt.categoryId,
      )
      if (result.error) {
        setStatusMessage({ type: 'error', text: tCR('error') })
        return
      }
      setPrompt(null)
      const msgKey = result.wasUpdate ? 'prompt.ruleUpdated' : 'prompt.ruleCreated'
      setStatusMessage({ type: 'success', text: tCR(msgKey, { count: result.backfillCount }) })
    })
  }

  function handleUndoBatch() {
    if (!latestBatch) return
    if (!batchConfirm) { setBatchConfirm(true); return }
    startBatchTransition(async () => {
      const result = await deleteImportBatch(latestBatch.id)
      if (result.error) {
        setStatusMessage({ type: 'error', text: result.error })
        setBatchConfirm(false)
      } else {
        setBatchConfirm(false)
        setStatusMessage({ type: 'success', text: tTx('import.undoBatchSuccess') })
      }
    })
  }

  async function handleChangeCategory(tx: TxWithRelations, categoryId: string | null) {
    if (gate.blocked()) return
    haptic('tap')
    setPrompt(null)
    const done = addPatch({ type: 'category', id: tx.id, categoryId })
    const totalsDone = markTotalsPending()
    const outcome = await runAction(() => setTransactionCategory(tx.id, categoryId, matchTarget(tx) ?? ''))
    done()
    totalsDone()
    if (!outcome.ok || !outcome.result.data) {
      toast.error(tToast('categoryFailed'))
      return
    }
    handleSaved(tx.id, categoryId, outcome.result.data)
  }

  async function handleToggleTransfer(txId: string, currentIsTransfer: boolean) {
    if (gate.blocked()) return
    haptic('tap')
    const next = !currentIsTransfer
    const done = addPatch({ type: 'transfer', id: txId, isTransfer: next })
    const totalsDone = markTotalsPending()
    const { ok } = await runAction(() => setTransactionIsTransfer(txId, next))
    done()
    totalsDone()
    if (!ok) toast.error(tToast('transferFailed'))
  }

  function getCategory(tx: TxWithRelations) {
    return tx.category_id ? categories.find(c => c.id === tx.category_id) ?? null : null
  }

  function getCategoryName(tx: TxWithRelations): string | null {
    if (!tx.category_id) return null
    return getCategory(tx)?.name ?? tx.categories?.name ?? null
  }

  function toEur(amount: number, currency: string): number {
    if (currency === 'EUR' || currency === reportingCurrency) return amount
    if (currency === 'GBP') return amount * gbpToEurRate
    return amount
  }

  // A plain render function: as a component it would remount on every render
  function renderPrompt(p: Prompt) {
    const isUpdate = p.existingRule
    const leadText = isUpdate
      ? tCR('prompt.update', { merchant: p.matchText, category: p.categoryName })
      : tCR('prompt.create', { merchant: p.matchText, category: p.categoryName })
    const extraText = p.matchCount > 0
      ? tCR('prompt.matches', { count: p.matchCount })
      : tCR('prompt.noMatches')
    const btnLabel = isUpdate ? tCR('prompt.updateRule') : tCR('prompt.createRule')

    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-teal/30 bg-teal-tint/40 px-4 py-2.5 text-caption text-ink">
        <span className="flex-1">{leadText} {extraText}</span>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="primary"
            onClick={gate.run(handleCreateRule)}
            aria-disabled={gate.offline || undefined}
            disabled={rulePending}
          >
            {rulePending && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
            {btnLabel}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setPrompt(null)}
          >
            {tCR('prompt.skip')}
          </Button>
        </div>
      </div>
    )
  }

  const activeStatus = externalBulkStatus ?? statusMessage
  const statusToast = activeStatus ? (
    <div
      role={activeStatus.type === 'error' ? 'alert' : 'status'}
      className={`rounded-full px-4 py-2 text-caption font-semibold ${
        activeStatus.type === 'success'
          ? 'bg-positive-tint text-positive'
          : 'bg-negative-tint text-negative'
      }`}
    >
      {activeStatus.text}
    </div>
  ) : null

  // Mobile import batch banner
  const mobileBatchBanner = latestBatch ? (
    <div className="rounded-[12px] bg-teal-tint/50 px-3.5 py-2.5 flex items-center justify-between gap-2 lg:hidden">
      <span className="text-caption font-semibold text-ink truncate">
        {latestBatch.filename ?? tTx('import.title')} ({latestBatch.row_count ?? 0} {tTx('import.rowCount', { count: latestBatch.row_count ?? 0 }).replace(/^\d+ /, '')})
      </span>
      {batchConfirm ? (
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-caption text-negative">{tTx('undoBatchConfirm', { count: latestBatch.row_count ?? 0 })}</span>
          <Button size="sm" variant="danger" onClick={gate.run(handleUndoBatch)} aria-disabled={gate.offline || undefined} disabled={batchPending}>
            {tTx('undoBatch')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setBatchConfirm(false)} disabled={batchPending}>
            {tCommon('cancel')}
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" className="shrink-0 text-teal" onClick={gate.run(handleUndoBatch)} aria-disabled={gate.offline || undefined} disabled={batchPending}>
          {tTx('undoBatch')}
        </Button>
      )}
    </div>
  ) : null

  // Categorising under the "Uncategorised" filter removes the row; keep the rule offer
  const orphanPrompt = prompt && !rows.some(tx => tx.id === prompt.txId) ? prompt : null

  if (rows.length === 0) {
    return (
      <>
        {statusToast}
        {orphanPrompt && renderPrompt(orphanPrompt)}
        <div className="flex h-40 items-center justify-center rounded-2xl border border-separator bg-surface text-body-sm text-text-secondary">
          {tTx('noTransactions')}
        </div>
      </>
    )
  }

  return (
    <>
      {statusToast}

      {orphanPrompt && renderPrompt(orphanPrompt)}

      {mobileBatchBanner}

      {/* Mobile card list */}
      <div className="content-in lg:hidden divide-y divide-separator rounded-2xl border border-separator bg-surface overflow-hidden">
        {rows.map(tx => {
          const effectiveIsTransfer = tx.is_transfer
          const isPositive   = Number(tx.amount) > 0
          const effectiveCat   = getCategory(tx)
          const categoryName   = getCategoryName(tx)
          const saving         = isSaving(tx.id)
          const categoryKind   = effectiveCat?.kind ?? tx.categories?.kind ?? null
          const { icon, tone } = resolveCategoryVisual(categoryName, categoryKind, effectiveIsTransfer, isPositive)

          const nativeAmount = formatMoney(Number(tx.amount), tx.currency, locale)
          const eurEquiv =
            tx.currency !== 'EUR' && tx.currency !== reportingCurrency
              ? `≈ ${formatMoney(toEur(Number(tx.amount), tx.currency), 'EUR', locale)}`
              : undefined

          return (
            <React.Fragment key={tx.id}>
              <div className={saving ? 'row-enter px-4' : 'px-4'}>
                <TransactionRow
                  title={tx.merchant ?? tx.description ?? '—'}
                  subtitle={`${tx.accounts?.name ?? '—'} · ${formatDate(tx.occurred_on, locale)}`}
                  amount={nativeAmount}
                  secondaryAmount={eurEquiv}
                  isPositive={isPositive}
                  isTransfer={effectiveIsTransfer}
                  categoryName={categoryName}
                  categoryKind={categoryKind}
                  icon={icon}
                  iconTone={tone}
                  pending={saving}
                  trailingAction={
                    saving ? (
                      <span className="text-caption font-semibold text-text-secondary">{tCommon('saving')}</span>
                    ) : effectiveIsTransfer ? (
                      <StatusBadge label={tTx('transferBadge')} color="neutral" />
                    ) : (
                      <CategoryCell
                        categoryId={tx.category_id}
                        categoryName={categoryName}
                        categories={categories}
                        onChange={categoryId => handleChangeCategory(tx, categoryId)}
                        onEditStart={() => setPrompt(null)}
                      />
                    )
                  }
                />
                {!saving && <div className="mb-2 flex items-center gap-2">
                  {tx.import_batch_id == null && !effectiveIsTransfer && (
                    <span className="inline-flex items-center rounded-full bg-separator-subtle px-2 py-0.5 text-caption font-semibold text-text-secondary">
                      {tTx('badges.manual')}
                    </span>
                  )}
                  <HapticTap className="ml-auto inline-flex">
                    <button
                      type="button"
                      onClick={() => handleToggleTransfer(tx.id, effectiveIsTransfer)}
                      aria-disabled={gate.offline || undefined}
                      title={effectiveIsTransfer ? tTx('unmarkTransfer') : tTx('markAsTransfer')}
                      className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption font-semibold text-text-secondary hover:bg-separator-subtle"
                    >
                      <ArrowLeftRight size={12} aria-hidden />
                      {effectiveIsTransfer ? tTx('unmarkTransfer') : tTx('markAsTransfer')}
                    </button>
                  </HapticTap>
                </div>}
              </div>
              {prompt?.txId === tx.id && (
                <div className="border-t border-separator px-4 py-3">
                  {renderPrompt(prompt)}
                </div>
              )}
            </React.Fragment>
          )
        })}
      </div>

      {/* Desktop table */}
      <div className="content-in hidden lg:block overflow-hidden rounded-[20px] border border-separator/80 bg-surface shadow-xs">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-separator bg-canvas text-caption font-semibold uppercase tracking-wide text-text-secondary">
              <th className="px-4 py-3 text-left">{tTx('date')}</th>
              <th className="px-4 py-3 text-left">{tTx('description')}</th>
              <th className="px-4 py-3 text-left">{tTx('account')}</th>
              <th className="px-4 py-3 text-left">{tTx('category')}</th>
              <th className="px-4 py-3 text-left">{tTx('irsRuleStatus')}</th>
              <th className="px-4 py-3 text-right">{tTx('amount')}</th>
              <th className="px-4 py-3 text-left w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-separator">
            {rows.map(tx => {
              const effectiveIsTransfer = tx.is_transfer
              const isPositive       = Number(tx.amount) > 0
              const effectiveCat     = getCategory(tx)
              const categoryName     = getCategoryName(tx)
              const saving           = isSaving(tx.id)
              const categoryKind     = effectiveCat?.kind ?? tx.categories?.kind ?? null
              const { icon: Icon, tone } = resolveCategoryVisual(categoryName, categoryKind, effectiveIsTransfer, isPositive)

              const nativeAmount = formatMoney(Number(tx.amount), tx.currency, locale)
              const eurEquiv =
                tx.currency !== 'EUR' && tx.currency !== reportingCurrency
                  ? `≈ ${formatMoney(toEur(Number(tx.amount), tx.currency), 'EUR', locale)}`
                  : undefined

              const irsStatus = computeIrsRuleStatus(tx, tx.category_id, categories, categoryRules, tTx, tCat)

              const toneColorMap: Record<string, string> = {
                emerald: 'bg-positive-tint text-positive',
                amber:   'bg-warning-tint text-warning-deep',
                blue:    'bg-info-tint text-info',
                purple:  'bg-purple-tint text-purple',
                teal:    'bg-teal-tint text-teal',
                rose:    'bg-negative-tint text-negative',
                slate:   'bg-canvas text-text-secondary',
              }

              return (
                <React.Fragment key={tx.id}>
                  <tr className={saving ? 'row-enter opacity-60' : 'hover:bg-row-hover'} data-pending={saving || undefined}>
                    {/* Date */}
                    <td className="px-4 py-3 text-caption text-text-secondary whitespace-nowrap">
                      {formatDate(tx.occurred_on, locale, { includeYear: true })}
                    </td>

                    {/* Merchant & description */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] ${toneColorMap[tone] ?? 'bg-canvas text-text-secondary'}`}
                        >
                          <Icon size={14} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-body-sm font-semibold text-ink truncate max-w-[200px]">
                              {tx.merchant ?? tx.description ?? '—'}
                            </span>
                            {tx.import_batch_id == null && !tx.is_transfer && (
                              <span className="shrink-0 inline-flex items-center rounded-full bg-separator-subtle px-2 py-0.5 text-caption font-semibold text-text-secondary">
                                {tTx('badges.manual')}
                              </span>
                            )}
                          </div>
                          {shouldShowDescription(tx.description, tx.merchant) && (
                            <span className="text-caption text-text-secondary truncate max-w-[200px] block">
                              {tx.description}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Account */}
                    <td className="px-4 py-3">
                      <div className="text-body-sm text-ink">{tx.accounts?.name ?? '—'}</div>
                      <div className="text-caption text-text-secondary">{tx.currency}</div>
                    </td>

                    {/* Category */}
                    <td className="px-4 py-3">
                      {saving ? (
                        <span className="text-caption font-semibold text-text-secondary">{tCommon('saving')}</span>
                      ) : effectiveIsTransfer ? (
                        <StatusBadge label={tTx('transferBadge')} color="neutral" />
                      ) : (
                        <CategoryCell
                          categoryId={tx.category_id}
                          categoryName={categoryName}
                          categories={categories}
                          onChange={categoryId => handleChangeCategory(tx, categoryId)}
                          onEditStart={() => setPrompt(null)}
                        />
                      )}
                    </td>

                    {/* IRS / Rule Status */}
                    <td className="px-4 py-3 text-caption text-text-secondary">
                      {irsStatus}
                    </td>

                    {/* Amount */}
                    <td className="px-4 py-3 text-right">
                      <div
                        className={`text-body-sm font-semibold tabular-nums ${
                          isPositive ? 'text-positive' : effectiveIsTransfer ? 'text-text-secondary' : 'text-ink'
                        }`}
                      >
                        {nativeAmount}
                      </div>
                      {eurEquiv && (
                        <div className="text-caption text-text-secondary tabular-nums">
                          ({eurEquiv})
                        </div>
                      )}
                    </td>

                    {/* Transfer toggle */}
                    <td className="px-4 py-3">
                      {!saving && (
                        <HapticTap className="inline-flex">
                          <button
                            type="button"
                            onClick={() => handleToggleTransfer(tx.id, effectiveIsTransfer)}
                      aria-disabled={gate.offline || undefined}
                            title={effectiveIsTransfer ? tTx('unmarkTransfer') : tTx('markAsTransfer')}
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-text-secondary hover:bg-separator-subtle hover:text-ink"
                          >
                            <ArrowLeftRight size={14} aria-hidden />
                          </button>
                        </HapticTap>
                      )}
                    </td>
                  </tr>

                  {prompt?.txId === tx.id && (
                    <tr>
                      <td colSpan={7} className="px-4 pb-3 pt-0">
                        {renderPrompt(prompt)}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
