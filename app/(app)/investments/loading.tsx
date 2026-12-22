import { PageLoading } from '@/components/brand/PageLoading'
import { InvestmentsSkeleton } from './_components/InvestmentsSkeleton'

export default function Loading() {
  return <PageLoading fallback={<InvestmentsSkeleton />} />
}
