import type { Metadata } from 'next'
import { ReportPage } from '@/components/report/report-page'

export const metadata: Metadata = {
  title: 'Report Lost Item',
  description: 'Report a lost item on campus so it can be matched with items that are handed in.',
}

export default function ReportLostPage() {
  return <ReportPage kind="lost" />
}
