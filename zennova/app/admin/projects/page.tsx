'use client'

import { RequireRole } from '../../../ui/RequireRole'
import { ProjectsPage } from '../../../ui/features/timesheet/TimesheetPages'

export default function Page() {
  return (
    <RequireRole role="Admin">
      <ProjectsPage />
    </RequireRole>
  )
}
