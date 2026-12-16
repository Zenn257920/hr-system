'use client'

import { RequireRole } from '../../../ui/RequireRole'
import { AttendancePage } from '../../../ui/features/attendance/AttendancePage'

export default function Page() {
  return (
    <RequireRole role="Admin">
      <AttendancePage />
    </RequireRole>
  )
}
