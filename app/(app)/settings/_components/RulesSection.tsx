'use client'

import { useState, useTransition } from 'react'
import { useOfflineGate } from '@/components/pwa/ConnectivityProvider'
import { useTranslations, useLocale } from 'next-intl'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { addRule, deleteRule, updateRuleCategory } from '../actions'
import { rerunRules } from '@/app/(app)/transactions/_components/actions'
import { formatDate } from '@/lib/utils'
import { getCategoryDisplayName } from '@/lib/categories-utils'
import { useToast } from '@/components/ui/Toast'
import { runAction } from '@/lib/run-action'
import { useOptimisticChanges } from '@/lib/use-optimistic-changes'
import { applyRuleChange, type RuleRow } from '@/lib/optimistic'
import type { Category } from '@/types/database'
import { exitDelay } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Props = {
  rules: RuleRow[]
  categories: Pick<Category, 'id' | 'name'>[]
}

export function RulesSection({ rules: savedRules, categories }: Props) {
  const t = useTranslations('CategoryRules')
  const tCat = useTranslations('Categories')
  const locale = useLocale()

  const tToast = useTranslations('Toast')
  const toast = useToast()
  const gate = useOfflineGate()
  const [rules, addChange] = useOptimisticChanges(savedRules, applyRuleChange)
  const [addMatchText, setAddMatchText] = useState('')
  const [addMatchType, setAddMatchType] = useState<'equals' | 'contains'>('equals')
  const [addCategoryId, setAddCategoryId] = useState('')
  const [addStatus, setAddStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [rerunPending, startRerunTransition] = useTransition()
  const [rerunStatus, setRerunStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [leaving, setLeaving] = useState<string | null>(null)
  const motion = (rule: RuleRow) => cn(rule.pending && 'row-enter opacity-60', leaving === rule.id && 'row-exit')

  async function handleDelete(ruleId: string) {
    if (gate.blocked()) return
    setLeaving(ruleId)
    const saving = runAction(() => deleteRule(ruleId))
    await exitDelay()
    const done = addChange({ type: 'delete', id: ruleId })
    const { ok } = await saving
    done()
    setLeaving(current => (current === ruleId ? null : current))
    if (!ok) toast.error(tToast('ruleDeleteFailed'))
  }

  async function handleUpdateCategory(ruleId: string, categoryId: string) {
    if (gate.blocked()) return
    const categoryName = categories.find(c => c.id === categoryId)?.name ?? ''
    const done = addChange({ type: 'category', id: ruleId, categoryId, categoryName })
    const { ok } = await runAction(() => updateRuleCategory(ruleId, categoryId))
    done()
    if (!ok) toast.error(tToast('ruleUpdateFailed'))
  }

  async function handleAdd() {
    if (gate.blocked()) return
    const matchText = addMatchText.trim()
    const categoryId = addCategoryId
    const matchType = addMatchType
    if (!matchText || !categoryId) return
    setAddMatchText('')
    setAddStatus(null)
    const done = addChange({
      type: 'add',
      rule: {
        id: `pending-${matchType}-${matchText}`,
        match_text: matchText,
        match_type: matchType,
        category_id: categoryId,
        categories: { name: categories.find(c => c.id === categoryId)?.name ?? '' },
        created_at: new Date().toISOString(),
        pending: true,
      },
    })
    const { ok } = await runAction(() => addRule(matchText, matchType, categoryId))
    done()
    if (ok) {
      setAddStatus({ type: 'success', text: t('saved') })
    } else {
      // Put the text back unless something new has been typed
      setAddMatchText(current => current || matchText)
      toast.error(tToast('ruleAddFailed'))
    }
  }

  function handleRerun() {
    setRerunStatus(null)
    startRerunTransition(async () => {
      const result = await rerunRules()
      if (result.error) {
        setRerunStatus({ type: 'error', text: result.error })
      } else if (result.count === 0) {
        setRerunStatus({ type: 'success', text: t('bulkNone') })
      } else {
        setRerunStatus({ type: 'success', text: t('bulkResult', { count: result.count }) })
      }
    })
  }

  return (
    <div className="rounded-[20px] border border-separator/80 bg-canvas lg:bg-surface p-6 shadow-xs">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-body font-bold text-ink lg:text-h2">{t('title')}</h2>
          {rules.length > 0 && (
            <span className="rounded-full bg-teal-tint px-2.5 py-0.5 text-label font-semibold text-teal">
              {t('rulesCount', { count: rules.length })}
            </span>
          )}
        </div>
        {rules.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            disabled={rerunPending}
            onClick={gate.run(handleRerun)}
            aria-disabled={gate.offline || undefined}
          >
            {rerunPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {t('bulkAction')}
          </Button>
        )}
      </div>

      {rerunStatus && (
        <div
          role={rerunStatus.type === 'error' ? 'alert' : 'status'}
          className={`mb-4 rounded-xl px-3 py-2 text-body-sm ${
            rerunStatus.type === 'success'
              ? 'bg-positive/10 text-positive'
              : 'bg-negative/10 text-negative'
          }`}
        >
          {rerunStatus.text}
        </div>
      )}

      {/* Mobile rule cards (< lg) */}
      {rules.length === 0 ? (
        <p className="mb-5 text-body-sm text-text-secondary lg:hidden">{t('noRules')}</p>
      ) : (
        <div className="flex flex-col gap-3 lg:hidden">
          {rules.map(rule => (
            <div key={rule.id} className={cn('rounded-xl bg-canvas px-4 py-3', motion(rule))}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-body-sm font-semibold text-ink">
                    &ldquo;{rule.match_text}&rdquo;
                  </span>
                  <span className="rounded-full bg-teal-tint px-2 py-0.5 text-label font-medium text-teal">
                    {t(`matchTypes.${rule.match_type}`)}
                  </span>
                </div>
                <button
                  onClick={() => handleDelete(rule.id)}
                  aria-disabled={gate.offline || undefined}
                  disabled={rule.pending}
                  aria-label={t('deleteRule')}
                  className="shrink-0 rounded-lg p-1 text-text-secondary hover:bg-negative/10 hover:text-negative transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <select
                value={rule.category_id}
                onChange={e => handleUpdateCategory(rule.id, e.target.value)}
                aria-disabled={gate.offline || undefined}
                disabled={rule.pending}
                aria-label={t('targetCategory')}
                className="w-full rounded-lg border border-separator bg-surface px-3 py-1.5 text-body-sm text-ink outline-none focus:border-teal"
              >
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{getCategoryDisplayName(cat, tCat)}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Desktop table (>= lg) */}
      <div className="hidden lg:block">
        {rules.length === 0 ? (
          <p className="mb-5 text-body-sm text-text-secondary">{t('noRules')}</p>
        ) : (
          <div className="mb-5 overflow-x-auto">
            <table className="w-full text-body-sm">
              <thead>
                <tr className="border-b border-separator text-label font-semibold uppercase tracking-wide text-text-secondary">
                  <th className="pb-3 pr-4 text-left">{t('matchText')}</th>
                  <th className="pb-3 pr-4 text-left">{t('matchType')}</th>
                  <th className="pb-3 pr-4 text-left">{t('category')}</th>
                  <th className="pb-3 pr-4 text-left">{t('createdAt')}</th>
                  <th className="pb-3 text-left" />
                </tr>
              </thead>
              <tbody className="divide-y divide-separator/50">
                {rules.map(rule => (
                  <tr key={rule.id} className={cn('transition-colors hover:bg-row-hover', motion(rule))}>
                    <td className="py-3 pr-4 font-medium text-ink">{rule.match_text}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-teal-tint px-2.5 py-0.5 text-label font-medium text-teal">
                        {t(`matchTypes.${rule.match_type}`)}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={rule.category_id}
                        onChange={e => handleUpdateCategory(rule.id, e.target.value)}
                aria-disabled={gate.offline || undefined}
                        disabled={rule.pending}
                        aria-label={t('targetCategory')}
                        className="rounded-lg border border-separator bg-canvas px-2.5 py-1.5 text-body-sm text-ink outline-none focus:border-teal"
                      >
                        {categories.map(cat => (
                          <option key={cat.id} value={cat.id}>{getCategoryDisplayName(cat, tCat)}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-text-secondary">
                      {formatDate(rule.created_at, locale, { includeYear: true })}
                    </td>
                    <td className="py-3">
                      <button
                        onClick={() => handleDelete(rule.id)}
                  aria-disabled={gate.offline || undefined}
                        disabled={rule.pending}
                        aria-label={t('deleteRule')}
                        className="rounded-lg p-1.5 text-text-secondary hover:bg-negative/10 hover:text-negative transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Inline Add Rule form (desktop) */}
        <div className="border-t border-separator/60 pt-5">
          <p className="mb-3 text-label font-semibold uppercase tracking-wide text-text-secondary">
            {t('addRule')}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <Input
              label={t('matchText')}
              value={addMatchText}
              onChange={e => setAddMatchText(e.target.value)}
              placeholder={t('matchTextPlaceholder')}
              containerClassName="min-w-[180px]"
            />
            <Select
              label={t('matchType')}
              value={addMatchType}
              onChange={e => setAddMatchType(e.target.value as 'equals' | 'contains')}
              containerClassName="min-w-[130px]"
            >
              <option value="equals">{t('matchTypes.equals')}</option>
              <option value="contains">{t('matchTypes.contains')}</option>
            </Select>
            <Select
              label={t('category')}
              value={addCategoryId}
              onChange={e => setAddCategoryId(e.target.value)}
              containerClassName="min-w-[160px]"
            >
              <option value="">—</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{getCategoryDisplayName(cat, tCat)}</option>
              ))}
            </Select>
            <Button
              onClick={handleAdd}
              aria-disabled={gate.offline || undefined}
              disabled={!addMatchText.trim() || !addCategoryId}
              size="md"
            >
                {t('addRule')}
            </Button>
          </div>
          {addStatus && (
            <div
              role={addStatus.type === 'error' ? 'alert' : 'status'}
              className={`mt-3 rounded-xl px-3 py-2 text-body-sm ${
                addStatus.type === 'success'
                  ? 'bg-positive/10 text-positive'
                  : 'bg-negative/10 text-negative'
              }`}
            >
              {addStatus.text}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Add Rule (< lg) */}
      <div className="mt-5 border-t border-separator/60 pt-5 lg:hidden">
        <p className="mb-3 text-label font-semibold uppercase tracking-wide text-text-secondary">
          {t('addRule')}
        </p>
        <div className="flex flex-col gap-3">
          <Input
            label={t('matchText')}
            value={addMatchText}
            onChange={e => setAddMatchText(e.target.value)}
            placeholder={t('matchTextPlaceholder')}
          />
          <div className="flex gap-3">
            <Select
              label={t('matchType')}
              value={addMatchType}
              onChange={e => setAddMatchType(e.target.value as 'equals' | 'contains')}
              containerClassName="flex-1"
            >
              <option value="equals">{t('matchTypes.equals')}</option>
              <option value="contains">{t('matchTypes.contains')}</option>
            </Select>
            <Select
              label={t('category')}
              value={addCategoryId}
              onChange={e => setAddCategoryId(e.target.value)}
              containerClassName="flex-1"
            >
              <option value="">—</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{getCategoryDisplayName(cat, tCat)}</option>
              ))}
            </Select>
          </div>
          <Button
            onClick={handleAdd}
              aria-disabled={gate.offline || undefined}
            disabled={!addMatchText.trim() || !addCategoryId}
            fullWidth
          >
            {t('addRule')}
          </Button>
          {addStatus && (
            <div
              role={addStatus.type === 'error' ? 'alert' : 'status'}
              className={`rounded-xl px-3 py-2 text-body-sm ${
                addStatus.type === 'success'
                  ? 'bg-positive/10 text-positive'
                  : 'bg-negative/10 text-negative'
              }`}
            >
              {addStatus.text}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
