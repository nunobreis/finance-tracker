import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Globe, UserRound } from 'lucide-react'

type Props = {
  greeting: ReactNode
  wallet: ReactNode
  desktopWallet: ReactNode
  quickActions: ReactNode
  spending: ReactNode
  recent: ReactNode
  bills: ReactNode
  gbpEurRate: ReactNode
  asOfPicker: ReactNode
}

/**
 * The dashboard's static layout, shared by the page and its loading skeleton so
 * the two can't drift apart.
 */
export function DashboardFrame({
  greeting,
  wallet,
  desktopWallet,
  quickActions,
  spending,
  recent,
  bills,
  gbpEurRate,
  asOfPicker,
}: Props) {
  const t = useTranslations('Dashboard')

  return (
    <div className="flex flex-1 flex-col bg-surface lg:bg-canvas">
      {/* Mobile Layout (01 — Dashboard) */}
      <div className="flex flex-1 flex-col lg:hidden">
        <div className="bg-linear-to-b from-ink via-teal via-70% to-teal-dark px-6 pt-4 pb-12 text-white">
          <div className="flex h-12 items-center justify-between gap-3">
            <h1 className="truncate text-h2 font-bold text-white">{greeting}</h1>
            <Link
              href="/account"
              aria-label={t('myAccount')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-glass-12 transition-colors hover:bg-glass-20"
            >
              <UserRound size={20} aria-hidden="true" />
            </Link>
          </div>

          <div className="flex justify-center pt-3.5 pb-[26px]">{wallet}</div>

          {quickActions}
        </div>

        <div className="-mt-6 flex flex-1 flex-col gap-4 rounded-t-[24px] bg-surface px-5 pt-6 pb-28">
          {spending}
          {recent}
          {bills}
        </div>
      </div>

      {/* Desktop Layout (01b — Dashboard Desktop) */}
      <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:gap-6 lg:px-9 lg:py-7">
        <div className="flex h-11 items-center justify-between">
          <h1 className="text-h1 font-bold text-ink">{t('title')}</h1>
          <div className="flex items-center gap-3">
            <div className="inline-flex h-[38px] items-center gap-2 rounded-full border border-separator bg-surface px-3.5">
              <Globe size={15} className="text-teal" />
              <span className="text-caption font-semibold text-ink tabular-nums">
                {t('gbpEur')} · {gbpEurRate}
              </span>
            </div>
            {asOfPicker}
          </div>
        </div>

        <div className="flex min-h-[308px] items-center justify-between gap-8 rounded-[24px] bg-linear-225 from-teal-dark via-teal via-38% to-ink py-7 pr-10 pl-7 text-white shadow-lg">
          {desktopWallet}

          <div className="flex flex-col items-end gap-7">
            <div className="flex flex-col items-end gap-1.5 text-right">
              <h2 className="text-h1 font-bold text-white">{greeting}</h2>
              <p className="text-body-sm font-medium text-glass-70">{t('heroSubtitle')}</p>
            </div>
            {quickActions}
          </div>
        </div>

        <div className="grid grid-cols-12 items-start gap-6">
          <div className="col-span-7">{recent}</div>
          <div className="col-span-5 flex flex-col gap-6">
            {spending}
            {bills}
          </div>
        </div>
      </div>
    </div>
  )
}
