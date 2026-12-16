'use client'

import { RequireRole } from '../../ui/RequireRole'
import { MyAttendancePage } from '../../ui/features/attendance/MyAttendancePage'

export default function Page() {
  return (
    <RequireRole role="Employee">
      <MyAttendancePage />
    </RequireRole>
  )
}
