'use client'

import { RequireRole } from '../../../ui/RequireRole'
import { QrScreenPage } from '../../../ui/features/qr-screen/QrScreenPage'

export default function Page() {
  return (
    <RequireRole role={['Admin', 'Display']} bare>
      <QrScreenPage />
    </RequireRole>
  )
}
