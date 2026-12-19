# Zennova HR refinement and QA

Testing used the production Next.js build on localhost, Chrome through Playwright, and the repository’s in-memory PostgreSQL test server. No production employee records were accessed or changed. No deployment was performed.

## Findings and changes

| Area | Confirmed issue | Change |
| --- | --- | --- |
| Settings | Several hash links lacked a target. One form submitted every setting, including unrelated fields. | Six hash-driven panels, active navigation, mobile selector, structured fields, per-category drafts, dirty tracking and save feedback. A fresh policy read preserves unrelated fields and detects conflicts on edited fields. |
| Mobile | Myanmar navigation used a single truncated line. The header showed the route fragment and allowed language controls to shrink. | Compact labels, current page title, fixed touch targets, safe-area spacing and a scrollable More dialog with keyboard focus management. |
| Dashboard | Greeting used the first word of the account name. The rate used the active headcount instead of the calculation denominator. The Present link initially selected All during client navigation. | Yangon greeting and full name, router-aware filters, accessible chart points, explicit period, icons, secondary actions and conditional rate display. The denominator is present + late + absent + waiting. |
| Localization | Static English copy bypassed preferences. External font requests failed in the sandbox and browser locale fallback produced English dates. | Centralized English keys, Myanmar translations, local Inter and Noto Sans Myanmar fonts with licenses, Myanmar month names and digits, and translation and date tests. |
| Attendance and leave | Generic empty states hid the distinction between filters and absent records. Cancelling the decision prompt could submit an empty reason. | Date, policy, filter and pending-queue messages. Cancelling a decision exits without a review request. |
| Projects, tasks and timesheets | Projects lacked search and filtering. Truncated text hid details. Due dates and decimal durations were difficult to scan. Time entry deletion lacked confirmation. | Project filters, full descriptions, overdue labels, hour/minute display, period navigation, daily totals and confirmation. |
| Shared UI | Dark colors obscured status text and controls. Dialog focus could escape. | Shared theme tokens, focus management, disabled controls and reduced-motion support. |
| Test setup | The isolated database applied the first migration twice and omitted the project tables. | Load the three existing migrations in order in the test database only. Test session refresh against the actual signed response with a synchronized browser clock. |

## Screenshots

The before images were captured from the original Git revision. Each run uses disposable fixtures, so timestamps and values changed by test workflows may differ. After images expand the screenshot viewport to show content above fixed controls.

| View | Before | After |
| --- | --- | --- |
| Dashboard, 375 px | [Before](screens/before-dashboard-375.png) | [After](screens/after-dashboard-375.png) |
| Dashboard, 1440 px | [Before](screens/before-dashboard-1440.png) | [After](screens/after-dashboard-1440.png) |
| Settings → Leave, 375 px | [Before](screens/before-settings-375.png) | [After](screens/after-settings-375.png) |
| Settings → Leave, 1440 px | [Before](screens/before-settings-1440.png) | [After](screens/after-settings-1440.png) |
| Myanmar dark dashboard, 320 px | | [After](screens/after-dashboard-my-dark-320.png) |

## Verification scope

The responsive suite covers login, ten administrator routes including the QR screen, and five employee routes. It checks 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels in English and Myanmar, each with light and dark themes. The automated checks measure page overflow, mobile navigation count and geometry, minimum 44-pixel targets, page exceptions and console errors. They also open and dismiss the More sheet using Escape. The suite does not visually compare every pixel or simulate a physical mobile keyboard.

The translation check scans literal translation calls, conditional labels, JSX text, field metadata and selected dynamic enums. It verifies Myanmar characters and interpolation placeholders. Runtime API strings, user data, audit payloads, browser-native validation and native date pickers are outside complete static coverage.

## Remaining limits

- The account contract exposes a full name and no preferred-name field. The task contract has no priority, so no priorities were inferred.
- The existing settings API replaces the full policy. A concurrent write between the fresh read and PUT can still race. Atomic conflict detection would require server support.
- The browser matrix covers desktop Chrome viewport emulation. Physical devices, native camera and GPS prompts, real email delivery, a native-speaker review and full WCAG AA certification remain unverified.
- The repo has no lint script. Temporary ESLint tooling checked TypeScript/JSX syntax, React hooks, duplicate imports and selected correctness rules without changing package dependencies.

## Results

| Check | Outcome |
| --- | --- |
| Temporary ESLint 9 with TypeScript parser and React Hooks rules | 100 files checked, zero errors or warnings |
| TypeScript | Passed |
| Unit and localization tests | 13 passed, including attendance calculations, leave exclusions, Yangon midnight, 463 translation entries and placeholder checks |
| Playwright browser and API integration tests | 13 passed in 1.8 minutes |
| Responsive checks | 16 routes × 11 widths × 4 language/theme combinations = 704 checks. No horizontal page overflow or mobile navigation geometry failures detected. No page exceptions or console errors recorded by the two responsive tests. |
| Production build | Passed, 47 static pages generated |

The browser suite covered authentication and refresh, concurrent QR scans, leave approvals and cancellation, corrections, CSV reports, all six dashboard card destinations, Add Employee, 30-day chart keyboard selection, settings deep links, category history, draft retention, discard confirmation and isolated saving. An administrator created and filtered a project, assigned a task to a test employee and saw its completion. The employee logged 90 minutes, marked the task done and verified the daily and weekly totals across period navigation.

To repeat the main checks, run `npm run typecheck`, `npm test`, `npm run build` and `npm run e2e` from `zennova/` with Chrome installed. Playwright starts the local test server. The concurrency test intentionally sends competing requests and the test server logs the rejected duplicate record.

## Modified and added files

Paths are relative to `zennova/`. Screenshot links above list the nine new captures.

```
app/globals.css
app/layout.tsx
next.config.mjs
public/fonts/inter/inter-latin-wght-normal.woff2
public/fonts/inter/LICENSE
public/fonts/myanmar/noto-sans-myanmar-myanmar-wght-normal.woff2
public/fonts/myanmar/LICENSE
tests/app.spec.ts
tests/login.ts
tests/refinement.spec.ts
tests/server.mjs
tests/translations.test.ts
tests/workflow.spec.ts
ui/components/Preferences.tsx
ui/components/layout/AppLayout.tsx
ui/components/ui/Calendar.tsx
ui/components/ui/Table.tsx
ui/components/ui/index.tsx
ui/features/Settings.tsx
ui/features/attendance/AttendancePage.tsx
ui/features/attendance/AttendanceTable.tsx
ui/features/attendance/Corrections.tsx
ui/features/attendance/MyAttendancePage.tsx
ui/features/auth/ChangePasswordModal.tsx
ui/features/auth/LoginPage.tsx
ui/features/dashboard/DashboardPage.tsx
ui/features/employee/HomePage.tsx
ui/features/employee/ScannerModal.tsx
ui/features/employees/EmployeesPage.tsx
ui/features/employees/Import.tsx
ui/features/employees/Profile.tsx
ui/features/leave/LeavePages.tsx
ui/features/leave/Notifications.tsx
ui/features/qr-screen/QrScreenPage.tsx
ui/features/reports/ReportsPage.tsx
ui/features/timesheet/TimesheetPages.tsx
ui/lib/format.ts
ui/lib/messages.ts
```
