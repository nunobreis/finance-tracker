import { PageLoading } from '@/components/brand/PageLoading'
import { BillsSkeleton } from './_components/BillsSkeleton'

export default function Loading() {
  return <PageLoading fallback={<BillsSkeleton />} />
}
