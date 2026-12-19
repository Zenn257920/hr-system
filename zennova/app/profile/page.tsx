'use client'

import { RequireRole } from '../../ui/RequireRole'
import { ProfilePage } from '../../ui/features/profile/ProfilePage'

export default function Page() {
  return (
    <RequireRole role={['Admin', 'Employee']}>
      <ProfilePage />
    </RequireRole>
  )
}
