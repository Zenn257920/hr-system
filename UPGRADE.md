# Zennova upgrade review

## Delivery order

1. Centralize attendance rules and calendar dates, protect scans, restore chart rendering, fix session expiry and recovery.
2. Connect the dashboard, staff directory, corrections, leave and reporting to shared services. Reuse the existing Next.js pages, design primitives, logo and database.
3. Add schedule and office settings, exports, optional notification adapters and operational controls.
4. Verify in a production build with synthetic employee records. Require staging validation before deployment.

## Evidence

| View | Original | Updated |
| --- | --- | --- |
| Mobile | [375 px](zennova/tests/screens/before-375.png) | [375 px](zennova/tests/screens/dashboard-375.png) |
| Desktop | [1440 px](zennova/tests/screens/before-1440.png) | [1440 px](zennova/tests/screens/dashboard-1440.png) |

The original Dashboard ran from the Git baseline with intercepted test-only responses representing the original missing-record behavior. The updated Dashboard ran against an in-memory PostgreSQL fixture. The visible chart and the change from absent to waiting are the expected differences. No production employee data was used.

## What the tests cover

- Unit tests exercise dates outside employment, weekends, public holidays, future days, cutoff, approved leave, overnight shifts, grace boundaries, missing checkout, overtime, timezone rollover, QR expiry and export escaping.
- Browser tests exercise authentication and role checks, session restoration and revocation, one retry on 401, refresh queueing, sleeping tabs, concurrent scans, reuse protection, single-use password resets, half days, leave conflicts, cancellation, audits, settings and report consistency. The timer tests advance browser time and simulate later token expiry values. API sign-in, authorization and cookie refresh run against the test server. Recovery tests seed a token digest and disable email.
- Chrome checks widths 320, 375, 390, 768, 1024 and 1440. These viewport checks cannot test device camera, location accuracy or iOS safe-area behavior.

## Release boundaries

See [setup and rollback](README.md) and [migration](zennova/migrations/001_hr.sql). The original EF migrations were unavailable. Perform a schema comparison and reconciliation of legacy leave units, schedules and employment dates on a disposable branch. Test high-volume reports and concurrent writers on Neon. The embedded database serializes work differently.

- Authorization keeps the two existing roles. No custom permission designer, branch-level tenancy or branch-specific payroll processing was introduced. Multiple GPS locations share the same organization.
- The payroll preview is an export for manual review. Estimates use a rate entered by the reviewer. Email and Telegram need a company delivery gateway. No external messages or transfers were initiated.
- Myanmar coverage is partial. The existing shared modal, native confirmation prompts and inline status surfaces are used. A standalone drawer library, full translation catalog and an exhaustive accessibility audit are outstanding.
- Employee and report pagination operate on fetched results. Policy and assignment changes can affect regenerated historical views. Large ranges may need server pagination or monthly snapshots. No retention schedule was assumed for audits.
- CSV imports have a restricted format and can partially succeed. Downloads use CSV, Excel XML and browser print-to-PDF. A payroll file format, currency, leave accrual period and detailed overtime policy need HR decisions.

## File inventory

Relative to the repository root, including this review.

### Created

- `UPGRADE.md`
- `zennova/app/admin/settings/page.tsx`
- `zennova/app/api/attendance/manual/route.ts`
- `zennova/app/api/auth/logout/route.ts`
- `zennova/app/api/auth/recovery/route.ts`
- `zennova/app/api/auth/refresh/route.ts`
- `zennova/app/api/corrections/route.ts`
- `zennova/app/api/employees/[id]/history/route.ts`
- `zennova/app/api/leave/cancel/route.ts`
- `zennova/app/api/preferences/route.ts`
- `zennova/app/api/settings/route.ts`
- `zennova/lib/notify.ts`
- `zennova/lib/policy.ts`
- `zennova/lib/recovery.ts`
- `zennova/lib/schedule.ts`
- `zennova/lib/session.ts`
- `zennova/migrations/001_hr.sql`
- `zennova/playwright.config.ts`
- `zennova/tests/app.spec.ts`
- `zennova/tests/base.sql`
- `zennova/tests/finish.ts`
- `zennova/tests/rules.test.ts`
- `zennova/tests/screens/before-1440.png`
- `zennova/tests/screens/before-375.png`
- `zennova/tests/screens/dashboard-1440.png`
- `zennova/tests/screens/dashboard-375.png`
- `zennova/tests/server.mjs`
- `zennova/ui/components/Preferences.tsx`
- `zennova/ui/components/ui/Calendar.tsx`
- `zennova/ui/components/ui/Table.tsx`
- `zennova/ui/features/Settings.tsx`
- `zennova/ui/features/attendance/Corrections.tsx`
- `zennova/ui/features/employees/Import.tsx`
- `zennova/ui/features/employees/Profile.tsx`
- `zennova/ui/features/leave/Notifications.tsx`
- `zennova/ui/lib/export.ts`

### Modified

- `.github/workflows/ci.yml`
- `.gitignore`
- `README.md`
- `zennova/.env.example`
- `zennova/app/api/attendance/me/route.ts`
- `zennova/app/api/attendance/route.ts`
- `zennova/app/api/attendance/scan/route.ts`
- `zennova/app/api/auth/login/route.ts`
- `zennova/app/api/dashboard/today/route.ts`
- `zennova/app/api/employees/[id]/route.ts`
- `zennova/app/api/employees/route.ts`
- `zennova/app/api/leave/[id]/approve/route.ts`
- `zennova/app/api/leave/[id]/reject/route.ts`
- `zennova/app/api/leave/route.ts`
- `zennova/app/api/qr/current/route.ts`
- `zennova/app/globals.css`
- `zennova/app/layout.tsx`
- `zennova/lib/account.ts`
- `zennova/lib/attendance.ts`
- `zennova/lib/auth.ts`
- `zennova/lib/dashboard.ts`
- `zennova/lib/db.ts`
- `zennova/lib/employees.ts`
- `zennova/lib/enums.ts`
- `zennova/lib/http.ts`
- `zennova/lib/leave.ts`
- `zennova/lib/mappers.ts`
- `zennova/lib/qr.ts`
- `zennova/lib/time.ts`
- `zennova/next.config.mjs`
- `zennova/package-lock.json`
- `zennova/package.json`
- `zennova/tsconfig.json`
- `zennova/ui/Providers.tsx`
- `zennova/ui/components/layout/AppLayout.tsx`
- `zennova/ui/components/ui/index.tsx`
- `zennova/ui/features/attendance/AttendancePage.tsx`
- `zennova/ui/features/attendance/AttendanceTable.tsx`
- `zennova/ui/features/attendance/MyAttendancePage.tsx`
- `zennova/ui/features/attendance/api.ts`
- `zennova/ui/features/auth/AuthContext.tsx`
- `zennova/ui/features/auth/ChangePasswordModal.tsx`
- `zennova/ui/features/auth/LoginPage.tsx`
- `zennova/ui/features/dashboard/DashboardPage.tsx`
- `zennova/ui/features/dashboard/api.ts`
- `zennova/ui/features/employee/HomePage.tsx`
- `zennova/ui/features/employee/ScannerModal.tsx`
- `zennova/ui/features/employees/EmployeesPage.tsx`
- `zennova/ui/features/employees/api.ts`
- `zennova/ui/features/leave/LeavePages.tsx`
- `zennova/ui/features/leave/api.ts`
- `zennova/ui/features/qr-screen/QrScreenPage.tsx`
- `zennova/ui/features/reports/ReportsPage.tsx`
- `zennova/ui/lib/apiClient.ts`
- `zennova/ui/lib/format.ts`
- `zennova/ui/types/index.ts`
