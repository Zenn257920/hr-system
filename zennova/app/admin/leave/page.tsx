'use client'

import { RequireRole } from '../../../ui/RequireRole'
import { AdminLeavePage } from '../../../ui/features/leave/LeavePages'

export default function Page() {
  return (
    <RequireRole role="Admin">
      <AdminLeavePage />
    </RequireRole>
  )
}
