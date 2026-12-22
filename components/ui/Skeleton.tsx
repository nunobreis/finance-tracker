import { cn } from '@/lib/utils'

type SkeletonProps = {
  /** `glass` is for dark surfaces (the gradient hero); `hero` is glass on mobile and solid on desktop. */
  tone?: 'default' | 'glass' | 'hero'
  className?: string
}

const toneClasses = {
  default: 'bg-separator after:via-glass-60',
  glass: 'bg-glass-20 after:via-glass-20',
  hero: 'bg-glass-20 after:via-glass-20 lg:bg-separator lg:after:via-glass-60',
}

/** Placeholder block with a soft shimmer. Size it with `className`. */
export function Skeleton({ tone = 'default', className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      data-skeleton=""
      className={cn(
        'relative block overflow-hidden rounded-md',
        'after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:to-transparent motion-reduce:after:hidden',
        toneClasses[tone],
        className,
      )}
    />
  )
}

/**
 * A line of text that hasn't loaded yet. Takes exactly one line-height of the
 * surrounding text style, so swapping in the real text doesn't move anything.
 * Put the text size on the parent.
 */
export function SkeletonText({ tone, className }: SkeletonProps) {
  return (
    <span aria-hidden="true" className="flex h-[1lh] items-center">
      <Skeleton tone={tone} className={cn('h-[0.75em] w-24', className)} />
    </span>
  )
}

export function SkeletonCircle({ tone, className }: SkeletonProps) {
  return <Skeleton tone={tone} className={cn('h-10 w-10 shrink-0 rounded-full', className)} />
}
