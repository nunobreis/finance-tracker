import { PageLoading } from '@/components/brand/PageLoading'
import { BudgetsSkeleton } from './_components/BudgetsSkeleton'

export default function Loading() {
  return <PageLoading fallback={<BudgetsSkeleton />} />
}
