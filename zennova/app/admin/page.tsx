'use client'

import { RequireRole } from '../../ui/RequireRole'
import { DashboardPage } from '../../ui/features/dashboard/DashboardPage'

export default function Page() {
  return (
    <RequireRole role="Admin">
      <DashboardPage />
    </RequireRole>
  )
}
