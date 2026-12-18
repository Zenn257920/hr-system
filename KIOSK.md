# QR kiosk / display mode

The office QR screen (`/admin/qr-screen`) is display-only:
- Rendered without the app shell — no sidebar, bottom nav, employee data, or admin actions.
- Shows only branding, clock, rotating QR, countdown and connection status.
- "Kiosk mode · fullscreen" locks the display; "Exit kiosk" requires re-entering the signed-in admin password (verified server-side via the existing login API) before returning to `/admin`.
- The dev-only copy-token helper is hidden while locked and never shown in production.

## Dedicated Display role (implemented, migration not applied to prod)
Implemented in redesign-v3:
- `Display` role (stored integer 2); migration `zennova/migrations/002_display_role.sql` (backward-compatible, NOT applied to prod yet — apply before creating display accounts).
- Server-side: Display allowed only on `GET /api/qr/current` plus session identity (me/change-password/refresh/logout). Every admin/employee API returns 403 for Display (default-deny in requireUser).
- Route guard: Display login lands on `/admin/qr-screen` only; exiting a Display kiosk signs it out (never unlocks into admin).
- Admin creates the account in Employees → Add employee → Role = "Display (QR kiosk only)", with its own email/password. No real account/password is seeded.
Seed steps: apply migration 002 → deploy → admin creates display account → sign in on entrance device → Kiosk mode fullscreen.
