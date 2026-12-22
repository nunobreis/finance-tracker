import { PanelSkeleton } from '@/components/layout/ScreenSkeletons'
import { Skeleton } from '@/components/ui/Skeleton'

export function ImportSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-6 bg-surface px-5 py-6 lg:bg-canvas lg:px-9 lg:py-7">
      <Skeleton className="h-10 w-full max-w-md rounded-full" />
      <PanelSkeleton />
    </div>
  )
}
