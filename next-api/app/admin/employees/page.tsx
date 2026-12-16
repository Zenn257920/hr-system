'use client'

import { RequireRole } from '../../../ui/RequireRole'
import { EmployeesPage } from '../../../ui/features/employees/EmployeesPage'

export default function Page() {
  return (
    <RequireRole role="Admin">
      <EmployeesPage />
    </RequireRole>
  )
}
