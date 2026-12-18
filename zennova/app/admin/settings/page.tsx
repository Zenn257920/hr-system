'use client';
import { RequireRole } from '@/ui/RequireRole';
import { Settings } from '@/ui/features/Settings';
export default function Page() {
  return (
    <RequireRole role="Admin">
      <Settings />
    </RequireRole>
  );
}
