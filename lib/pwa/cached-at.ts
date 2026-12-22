/** Reads the worker's timestamp. Anything that isn't a real date counts as missing. */
export function parseCachedAt(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "14:32" for today, "21 Dec, 14:32" for an earlier day. */
export function formatCachedAt(date: Date, now: Date, locale: string): string {
  const sameDay = date.toDateString() === now.toDateString()
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...(sameDay ? {} : { day: 'numeric', month: 'short' }),
  }).format(date)
}
