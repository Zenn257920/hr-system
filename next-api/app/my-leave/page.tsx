'use client'

import { RequireRole } from '../../ui/RequireRole'
import { MyLeavePage } from '../../ui/features/leave/LeavePages'

export default function Page() {
  return (
    <RequireRole role="Employee">
      <MyLeavePage />
    </RequireRole>
  )
}
