import type { Metadata } from 'next'
import { ReportPage } from '@/components/report/report-page'

export const metadata: Metadata = {
  title: 'Report Found Item',
  description: 'Report an item you found on campus so it can be returned to its owner.',
}

export default function ReportFoundPage() {
  return <ReportPage kind="found" />
}
