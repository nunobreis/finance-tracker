import { getLocale, getTranslations } from 'next-intl/server'
import { WalletCard } from '@/components/ui/WalletCard'
import { formatMoney } from '@/lib/utils'
import { getAccounts, getNetWorth, getReporting } from './dashboard-data'

export async function WalletSection({ asOf, className }: { asOf: string | undefined; className?: string }) {
  const [t, locale, netWorth, { currency, rate }, activeAccounts] = await Promise.all([
    getTranslations('Dashboard'),
    getLocale(),
    getNetWorth(asOf),
    getReporting(),
    getAccounts(),
  ])

  const gbpExposure =
    netWorth.breakdown.accounts.filter(a => a.currency === 'GBP').reduce((s, a) => s + a.balance_native, 0) +
    netWorth.breakdown.holdings.filter(h => h.currency === 'GBP').reduce((s, h) => s + h.value_native, 0)

  const activeIds = new Set(activeAccounts.map(a => a.id))
  const walletAccounts = netWorth.breakdown.accounts
    .filter(a => activeIds.has(a.id))
    .map(a => ({
      id: a.id,
      name: a.name,
      value: formatMoney(a.balance_native, a.currency, locale),
      meta: a.currency === currency ? undefined : `≈ ${formatMoney(a.balance_eur * rate, currency, locale)}`,
    }))

  return (
    <WalletCard
      className={className}
      label={t('totalNetWorth')}
      value={formatMoney(netWorth.total_eur * rate, currency, locale)}
      total={{ amount: netWorth.total_eur * rate, currency, locale }}
      meta={t('gbpExposure', { amount: formatMoney(gbpExposure, 'GBP', locale) })}
      accountsLabel={t('accountsCount', { count: activeAccounts.length })}
      accounts={walletAccounts}
      allAccountsLabel={t('allAccounts')}
      manageAccountsLabel={t('manageAccounts')}
      switcherAriaLabel={t('switchAccount')}
    />
  )
}
