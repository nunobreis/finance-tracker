import { Skeleton, SkeletonCircle, SkeletonText } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

/* Building blocks shared by the route skeletons. Class names mirror the real
   components so heights match. */

/** For ScreenHero's `eyebrow`, `metric` and `subtitle` slots. */
export function HeroLine({ className }: { className?: string }) {
  return <SkeletonText tone="hero" className={className} />
}

/** Pill-shaped placeholder for a header button. */
export function HeroButton({ className }: { className?: string }) {
  return <Skeleton tone="hero" className={cn('h-8 w-28 shrink-0 rounded-full', className)} />
}

/** Desktop row of three summary cards (mirrors components/ui/SummaryCard). */
export function SummaryRowSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('hidden lg:grid lg:grid-cols-3 lg:gap-4', className)}>
      {[0, 1, 2].map(i => (
        <div key={i} className="flex flex-col gap-3 rounded-[20px] border border-separator/80 bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-body-sm"><SkeletonText className="w-28" /></span>
            <SkeletonCircle className="h-9 w-9" />
          </div>
          <div className="text-h1-sm"><SkeletonText className="w-36" /></div>
        </div>
      ))}
    </div>
  )
}

/** Section heading row shown above the card list on mobile. */
export function ListHeadingSkeleton() {
  return (
    <div className="flex h-8 items-center justify-between lg:hidden">
      <span className="text-body"><SkeletonText className="w-32" /></span>
      <Skeleton className="h-8 w-20 rounded-full" />
    </div>
  )
}

/** A card with an icon, two lines and an amount. */
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3 rounded-[16px] bg-canvas p-4 lg:rounded-[20px] lg:border lg:border-separator/80 lg:bg-surface lg:p-5 lg:shadow-xs', className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SkeletonCircle />
          <div className="flex flex-col gap-0.5">
            <span className="text-body"><SkeletonText className="w-32" /></span>
            <span className="text-caption"><SkeletonText className="w-20" /></span>
          </div>
        </div>
        <span className="text-body"><SkeletonText className="w-20" /></span>
      </div>
      <Skeleton className="h-2 w-full rounded-full" />
    </div>
  )
}

export function CardListSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)}
    </div>
  )
}

/** Desktop table: header band plus rows. */
export function TableSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('hidden overflow-hidden rounded-[20px] border border-separator/80 bg-surface shadow-xs lg:block', className)}>
      <div className="border-b border-separator bg-canvas px-5 py-3.5 text-caption">
        <SkeletonText className="w-40" />
      </div>
      <div className="divide-y divide-separator-subtle">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-3.5">
            <SkeletonCircle className="h-8 w-8" />
            <span className="flex-1 text-body-sm"><SkeletonText className="w-48" /></span>
            <span className="text-body-sm"><SkeletonText className="w-24" /></span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** A form/settings panel. */
export function PanelSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-4 rounded-[20px] border border-separator/80 bg-canvas p-6 shadow-xs lg:bg-surface">
      <span className="text-h2"><SkeletonText className="w-40" /></span>
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} className="h-11 w-full rounded-xl" />)}
    </div>
  )
}
