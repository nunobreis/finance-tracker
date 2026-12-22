import { PageLoading } from '@/components/brand/PageLoading'
import { AccountSkeleton } from './_components/AccountSkeleton'

export default function Loading() {
  return <PageLoading fallback={<AccountSkeleton />} />
}
