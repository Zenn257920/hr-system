'use client'

import { RequireRole } from '../../../ui/RequireRole'
import { ReportsPage } from '../../../ui/features/reports/ReportsPage'

export default function Page() {
  return (
    <RequireRole role="Admin">
      <ReportsPage />
    </RequireRole>
  )
}
