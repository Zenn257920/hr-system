'use client'

import { RequireRole } from '../../ui/RequireRole'
import { TimesheetPage } from '../../ui/features/timesheet/TimesheetPages'

export default function Page() {
  return (
    <RequireRole role="Employee">
      <TimesheetPage admin={false} />
    </RequireRole>
  )
}
