# HR Attendance — Next.js full-stack app

One Next.js app: UI pages, API route handlers, and QR attendance logic in a
single deployable. Live: https://hr-api-sage.vercel.app

## Structure

```text
app/            Pages (login, admin/*, home, my-*) + api/ route handlers + health/
ui/             Client UI: components, features (auth, dashboard, attendance,
                employees, leave, employee scan, qr-screen, reports), lib, types
lib/            Server logic: db (Neon), auth (JWT), qr (HMAC token),
                time (Asia/Yangon), services (account/employees/attendance/leave/dashboard)
```

The browser calls the API same-origin (`/api/...`); no CORS setup needed.

## Environment variables

| Variable       | Purpose                                             |
| -------------- | --------------------------------------------------- |
| `DATABASE_URL` | Neon direct connection string (`postgresql://...`)  |
| `JWT_SECRET`   | Long random secret for signing JWTs                 |
| `QR_SECRET`    | Different long random secret for signing QR tokens  |
| `CORS_ORIGIN`  | Optional legacy allowlist; same-origin UI needs none |

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in real values
npm run dev                  # http://localhost:3000
```

## Deploy (Vercel)

Import the repo, Root Directory = `next-api`, set the env vars above.
Pushes to `main` auto-deploy. Camera QR scanning needs HTTPS (Vercel provides it).
