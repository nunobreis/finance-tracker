import { PageLoading } from '@/components/brand/PageLoading'
import { AccountsSkeleton } from './_components/AccountsSkeleton'

export default function Loading() {
  return <PageLoading fallback={<AccountsSkeleton />} />
}
