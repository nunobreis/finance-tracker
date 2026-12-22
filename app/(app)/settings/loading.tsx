import { PageLoading } from '@/components/brand/PageLoading'
import { SettingsSkeleton } from './_components/SettingsSkeleton'

export default function Loading() {
  return <PageLoading fallback={<SettingsSkeleton />} />
}
