# Zennova HR Attendance

Next.js App Router, TypeScript, React Query, Axios, Tailwind and Neon PostgreSQL. Run commands from `zennova/` with Node 22 or newer and npm. The existing EF database remains the source of employee and attendance history.

## Rollout and rollback

1. Back up the database and rehearse on a disposable Neon branch. This repository has no baseline EF migration. Compare the actual quoted tables, integer roles, time types, foreign keys, identity defaults and check constraints against the service queries. The reduced schema in `tests/base.sql` is only for automated tests.
2. Check for duplicate workdays with the query below. If it returns rows, stop and have HR reconcile them before adding the unique index. The migration never deletes records. Plan for table locks during index creation.
3. Run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/001_hr.sql` against the test branch first, or execute the full transaction in Neon's SQL editor. This additive script is required before starting the new version. An existing database and admin are required.
4. Review joining and end dates, schedules, holidays, leave units and balances before releasing reports. Legacy leave requests have unknown units. Reconcile and populate those with HR-verified values before enabling caps. Check whether legacy constraints allow cancelled status 3 and custom leave type 4. The app preserves the existing numeric mappings for the first four types.
5. Copy `.env.example` to `.env.local` for local development and supply development secrets. Run `npm ci`, `npm run dev` and sign in at http://localhost:3000. Never use a production database for tests. Test the configured origin, cookies, roles, overnight policies and camera on HTTPS staging.
6. After release approval, back up again, apply the verified migration, configure the same variables in Vercel, select root `zennova`, and deploy the verified build. Existing sessions must sign in again. Check `/health`, login, refresh, employee access restrictions, scans, approvals and a known monthly report. The health endpoint only checks the process.
7. To roll back, pause writes and restore the previous app release. Leave the additive tables and columns in place. Review new status and type values with HR before using an older release. Avoid restoring over newer records. Revoke outstanding sessions if reverting security changes.

```sql
SELECT "EmployeeId", "WorkDate", count(*)
FROM "AttendanceRecords"
GROUP BY 1,2 HAVING count(*) > 1;
```

## Configuration

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | Neon direct HTTPS-compatible PostgreSQL connection string |
| JWT_SECRET, QR_SECRET | Distinct cryptographically random secrets, at least 32 bytes each |
| NEXT_PUBLIC_TIMEZONE | IANA business zone, defaults to Asia/Yangon. Rebuild after changing |
| CORS_ORIGIN | Optional allowlist. Cookie operations require same host and X-HR-Session header |
| APP_ORIGIN, RESET_WEBHOOK, RESET_WEBHOOK_KEY | Optional HTTPS site origin, HTTPS email gateway and bearer secret. Gateway receives JSON with email and link. Never log reset URLs |
| NOTIFY_WEBHOOK, NOTIFY_KEY | Optional HTTPS gateway and bearer key. Receives event, requestId, employeeId, status and opt-in email/telegram flags. Gateway maps recipients and delivers |
| HR_QA | Optional 1 for isolated .next-qa builds. Use the same setting for build and e2e |

Keep both webhook groups blank during development. Without reset delivery, recovery gives the same generic message but sends no email. Use an approved internal account-recovery procedure. Do not bulk import until delivery is verified. No payroll transfers are implemented. Payroll preview exports hours and optional estimates for manual review.

## Authentication

The browser keeps the signed 15-minute access JWT in memory. A single timer reads exp and renews 60 seconds early. Focus, visibility changes and API requests check the deadline. Requests share a pending refresh. A 401 permits one retry. Refresh failure clears browser state and navigates to the expired-session message. Only a non-secret session ID is retained in local storage. The 12-hour absolute session preserves the former login horizon. Its random cookie is HttpOnly, SameSite Strict and Secure in production. PostgreSQL holds only the digest. Each authorized call checks account state, role, session expiry and version. Password and role changes invalidate sessions. Each reset link expires after 20 minutes and can be consumed once. Schedule maintenance of expired hr_limits and hr_sessions rows. Apply host-level traffic limits in addition to the account-based login and recovery limits.

## Business rules to verify

- Admin Settings controls staff schedules, office coordinates, QR duration, holidays and leave allowances. Weekdays default to Monday through Friday, no seeded holidays. Shift days override company days. Joining defaults to the local account creation day. Last employment day is inclusive. Inactive accounts retain recorded history.
- All punches use server timestamps. Shift start day identifies overnight work. No shift means a calendar day with no lateness. The absence cutoff defaults to shift end, or a configured number of minutes from start capped at shift end. Absence starts strictly after cutoff. Grace includes the deadline minute. A half day moves the working start or finish to the midpoint. Early departure and overtime count whole minutes relative to scheduled end. No break deductions, rounding policy or pay multiplier is assumed.
- Rate equals present plus late divided by present, late, absent and waiting. Full approved leave and future days are excluded. Recorded work on a day off remains visible. Rules and current role/department/shift are applied at read time. Changing schedules can change historical calculations. Export approved periods before changing policies.
- Leave caps default to uncapped lifetime units per employee and type. No assumed annual reset or accrual. Approved units are deducted by summing approved rows under an employee lock. Cancellation releases units. A half day takes 0.5 and occupies its date for overlap checks. Custom type names should remain stable. Medical leave uses Sick. Previously approved dates are shown in attendance without creating punches.
- The QR lifetime defaults to 30 seconds and accepts 10–90 seconds. Each employee can use a given nonce once. First scan checks in, second checks out after at least two minutes. GPS is optional and supports several office radii. Device coordinates are untrusted proximity evidence. If unavailable, use correction requests. Admin applies an audited change before approving a request.
- Reports support a week starting on the selected date and inclusive ranges up to 366 days. Excel uses SpreadsheetML XML. Use print to save PDF. Employee CSV imports support 1–50 simple unquoted rows, up to 100 KB. Columns must be Name,Email,Position,Joined with ISO dates. Import stops at the first failed account and leaves saved rows intact.
- Language and theme are per browser. Myanmar translation covers navigation, common actions, fields and statuses. Some forms, analytics and error messages remain English.

## Verification

Run `npm run typecheck`, `npm test`, `npm run build`, then `npm run e2e`. E2E needs installed Chrome, a production build and free loopback ports 4173 and 4174. It starts Next against an in-memory PGlite fixture via a local Neon HTTP adapter, overrides credentials and disables delivery. Keep this runner on a trusted local machine. No standalone lint script was provided. Playwright saves test-data screenshots under `tests/screens`. When dev is running, set `$env:HR_QA='1'` in PowerShell before build and e2e.

The test schema is an approximation. Validate on a real staging branch for Neon transaction concurrency, EF compatibility and query performance. Real camera, GPS, notification providers, Vercel proxy behavior and daylight-saving transitions outside Yangon require staging checks.
