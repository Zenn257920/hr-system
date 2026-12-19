'use client'

import { RequireRole } from '../../ui/RequireRole'
import { TasksPage } from '../../ui/features/timesheet/TimesheetPages'

export default function Page() {
  return (
    <RequireRole role="Employee">
      <TasksPage admin={false} />
    </RequireRole>
  )
}
