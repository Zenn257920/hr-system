-- Display (QR kiosk) role: stored as integer 2 in Employees.Role
-- (Admin=0, Employee=1, Display=2). Backward-compatible: no data changes.
-- Apply BEFORE deploying code that creates Display accounts.
BEGIN;
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = '"Employees"'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%"Role"%'
  LOOP
    EXECUTE format('ALTER TABLE "Employees" DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
ALTER TABLE "Employees" ADD CONSTRAINT employees_role_check CHECK ("Role" IN (0, 1, 2));
COMMENT ON COLUMN "Employees"."Role" IS '0=Admin, 1=Employee, 2=Display (QR kiosk only)';
COMMIT;
