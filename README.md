# HR Attendance System

QR-scan attendance for a real company: HR Admin dashboard, employee phone
check-in/out by scanning a rotating office QR code, leave requests, and
monthly reports with CSV export.

**Stack:** one Next.js full-stack app (App Router pages + API route
handlers, TypeScript, Tailwind CSS) + Neon PostgreSQL, deployed on Vercel.
Live: https://hr-api-sage.vercel.app

## How it works

1. The office screen stays logged in as **Admin** and shows a QR code that
   rotates every **30 seconds** (`GET /api/qr/current`, Admin only).
2. An employee logs in on their phone and scans it. The token is
   HMAC-signed by the server, so screenshots expire and tokens cannot be
   forged at home.
3. First scan of the day = **check-in** (Present, or Late after shift start
   + grace). Second scan = **check-out**. Further scans are rejected, and an
   accidental double-scan within 2 minutes does not check you out.
4. Times are stored in UTC and evaluated in **Asia/Yangon** time.
5. HR can correct a record manually; every correction writes an **audit log**
   (who, when, old value, new value, reason).

## Run it locally

You need Node.js 18+ and a Neon PostgreSQL database. One terminal:

```bash
cd zennova
npm install
cp .env.example .env.local   # fill in DATABASE_URL, JWT_SECRET, QR_SECRET
npm run dev                  # UI + API on http://localhost:3000
```

Set these variables in `zennova/.env.local`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Direct Neon PostgreSQL connection string |
| `JWT_SECRET` | Long random secret for signing JWTs |
| `QR_SECRET` | Separate long random secret for signing QR tokens |
| `CORS_ORIGIN` | Optional comma-separated list of allowed origins. Leave unset for the same-origin UI. |

To test scanning without a camera: log in as Admin, open **QR Screen**,
then log in as an employee and use **Scan QR → paste token** (the copy-token
helper only appears in development builds).

## Architecture (clean, no duplication)

```text
zennova/                  (the single full-stack app)
  app/           Pages: login, admin/*, home, my-attendance, my-leave
  app/api/       Thin route handlers: auth, parse, call a service, respond
  app/health/    GET /health
  lib/           Server: db (single Neon client), auth (JWT), qr (HMAC token),
                 time (Asia/Yangon rules), enums, mappers, http, services
  ui/features/   auth, dashboard, attendance, employees, leave,
                 employee (scan home), qr-screen, reports
  ui/components/ Shared UI + layout (sidebar desktop, bottom nav phone)
  ui/lib/        apiClient (single axios instance, same-origin /api)
  ui/types/      TypeScript types matching the API DTOs
```

Rules that keep it maintainable:

- Route handlers never contain business logic; services never return raw
  database rows.
- The UI never creates its own HTTP client or repeats UI styling —
  shared components and `apiClient` only.
- Errors are `AppError` on the API (one handler formats ProblemDetails) and
  `apiErrorMessage()` in the UI (one place reads them).

## Deploy (Neon + Vercel)

1. **Database — Neon:** create a PostgreSQL project (Singapore region).
   The schema is the existing EF-created one (quoted PascalCase tables,
   integer enums); the API reads/writes it as-is.
2. **App — Vercel:** import this repo, Root Directory `zennova`, and set
   env vars `DATABASE_URL` (Neon direct connection string), `JWT_SECRET`,
   and `QR_SECRET` (two different long random secrets). UI and API share
   one domain; `GET /health` returns `{"status":"ok"}`. Camera QR
   scanning needs HTTPS, which Vercel provides.
3. Log in as the seeded admin, change the password (sidebar / top-bar lock
   icon → Change password), then create real employee accounts.

## Deliberately left for later

- Password-reset email (HR resets by deactivating/recreating for now;
  everyone can change their own password in the app)
- GPS geofence / device binding as extra anti-cheating
- Payroll, overtime rules, holidays calendar, multi-company (SaaS)
- Automated tests
