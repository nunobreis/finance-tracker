import { PageLoading } from '@/components/brand/PageLoading'
import { NetWorthSkeleton } from './_components/NetWorthSkeleton'

export default function Loading() {
  return <PageLoading fallback={<NetWorthSkeleton />} />
}
