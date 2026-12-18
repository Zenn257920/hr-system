BEGIN;
ALTER TABLE "Employees"
 ADD COLUMN IF NOT EXISTS "NotifyEmail" boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS "NotifyTelegram" boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS "Joined" date,
 ADD COLUMN IF NOT EXISTS "Ended" date,
 ADD COLUMN IF NOT EXISTS "Version" integer NOT NULL DEFAULT 0,
 ADD COLUMN IF NOT EXISTS "ResetDigest" text,
 ADD COLUMN IF NOT EXISTS "ResetUntil" timestamptz;
ALTER TABLE "Shifts" ADD COLUMN IF NOT EXISTS "Days" integer[], ADD COLUMN IF NOT EXISTS "CutoffMinutes" integer;
ALTER TABLE "LeaveRequests" ADD COLUMN IF NOT EXISTS "LeaveName" text, ADD COLUMN IF NOT EXISTS "Half" text, ADD COLUMN IF NOT EXISTS "Units" numeric, ADD COLUMN IF NOT EXISTS "Decision" text;
CREATE TABLE IF NOT EXISTS hr_settings(id boolean PRIMARY KEY DEFAULT true CHECK(id), policy jsonb NOT NULL DEFAULT '{}');
INSERT INTO hr_settings DEFAULT VALUES ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS hr_limits(bucket text PRIMARY KEY, hits integer NOT NULL, until_time timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS hr_changes(id serial PRIMARY KEY, actor integer NOT NULL, kind text NOT NULL, details jsonb NOT NULL, created timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS hr_corrections(id serial PRIMARY KEY, employee integer REFERENCES "Employees"("Id"), day date NOT NULL, reason text NOT NULL, state text DEFAULT 'Pending', created timestamptz DEFAULT now(), reviewer integer, decision text);
CREATE UNIQUE INDEX IF NOT EXISTS pending_correction ON hr_corrections(employee,day) WHERE state='Pending';
CREATE UNIQUE INDEX IF NOT EXISTS hr_one_day ON "AttendanceRecords" ("EmployeeId","WorkDate");
CREATE INDEX IF NOT EXISTS hr_dates ON "AttendanceRecords" ("WorkDate");
CREATE INDEX IF NOT EXISTS hr_leave ON "LeaveRequests" ("EmployeeId","Status","StartDate","EndDate");
CREATE TABLE IF NOT EXISTS hr_qr_use(employee integer NOT NULL, nonce uuid NOT NULL, expires timestamptz NOT NULL, PRIMARY KEY(employee,nonce));
CREATE INDEX IF NOT EXISTS qr_use_expiry ON hr_qr_use(expires);
CREATE TABLE IF NOT EXISTS hr_sessions(id uuid PRIMARY KEY,digest text UNIQUE NOT NULL, employee integer REFERENCES "Employees"("Id"), version integer NOT NULL, expires timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS session_expiry ON hr_sessions(expires);
COMMIT;
