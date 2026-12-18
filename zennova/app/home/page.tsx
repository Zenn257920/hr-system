'use client'

import { RequireRole } from '../../ui/RequireRole'
import { HomePage } from '../../ui/features/employee/HomePage'

export default function Page() {
  return (
    <RequireRole role="Employee">
      <HomePage />
    </RequireRole>
  )
}
