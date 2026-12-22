import { PageLoading } from '@/components/brand/PageLoading'
import { ImportSkeleton } from './_components/ImportSkeleton'

export default function Loading() {
  return <PageLoading fallback={<ImportSkeleton />} />
}
