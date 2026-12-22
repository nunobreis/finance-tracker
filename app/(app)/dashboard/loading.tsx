import { PageLoading } from '@/components/brand/PageLoading'
import { DashboardSkeleton } from './_components/DashboardSkeleton'

export default function Loading() {
  return <PageLoading fallback={<DashboardSkeleton />} />
}
