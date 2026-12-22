'use client'

import { useLayoutEffect, useRef } from 'react'
import { countStep, DUR_SLOW_MS, prefersReducedMotion } from '@/lib/motion'
import { formatMoney } from '@/lib/utils'

type Props = {
  value: number
  currency: string
  locale: string
  signDisplay?: 'auto' | 'always'
}

/** A money amount that counts to its new value when it changes. */
export function CountUp({ value, currency, locale, signDisplay }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  const text = formatMoney(value, currency, locale, { signDisplay })

  useLayoutEffect(() => {
    // Write into React's own text node; replacing it would strand later updates
    const node = ref.current?.firstChild
    const from = shown.current
    shown.current = value
    if (!node || from === value || prefersReducedMotion()) return

    const write = (n: number) => {
      shown.current = n
      node.nodeValue = formatMoney(n, currency, locale, { signDisplay })
    }
    // Before paint, so the new figure doesn't flash ahead of the count
    write(from)
    let start: number | null = null
    let frame = requestAnimationFrame(function step(now) {
      start ??= now
      const progress = (now - start) / DUR_SLOW_MS
      write(countStep(from, value, progress))
      if (progress < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, currency, locale, signDisplay])

  return <span ref={ref}>{text}</span>
}
