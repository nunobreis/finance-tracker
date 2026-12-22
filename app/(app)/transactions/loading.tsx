import { PageLoading } from '@/components/brand/PageLoading'
import { TransactionsSkeleton } from './_components/TransactionsSkeleton'

export default function Loading() {
  return <PageLoading fallback={<TransactionsSkeleton />} />
}
