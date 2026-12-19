-- Unified Tasks & Timesheet (kanban) + Team Leader permissions.
-- Backward-compatible: additive columns/tables, Pending renamed to To Do.
-- Apply BEFORE deploying code that uses the kanban board.
BEGIN;

-- Team Leader is a flag on an Employee account (attendance/leave unchanged).
ALTER TABLE "Employees" ADD COLUMN IF NOT EXISTS is_team_leader boolean NOT NULL DEFAULT false;

-- HR Admin grants a Team Leader access to specific projects.
CREATE TABLE IF NOT EXISTS hr_project_access (
  project_id integer NOT NULL REFERENCES hr_projects(id) ON DELETE CASCADE,
  employee_id integer NOT NULL REFERENCES "Employees"("Id") ON DELETE CASCADE,
  granted_by integer REFERENCES "Employees"("Id"),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, employee_id)
);
CREATE INDEX IF NOT EXISTS hr_project_access_employee ON hr_project_access (employee_id);

-- Project code is the task-key prefix, e.g. CIS -> CIS-112.
ALTER TABLE hr_projects ADD COLUMN IF NOT EXISTS code text NOT NULL DEFAULT '';
UPDATE hr_projects
SET code = upper(left(regexp_replace(name, '[^A-Za-z0-9]', '', 'g'), 6))
WHERE code = '';
UPDATE hr_projects SET code = 'TASK' WHERE code = '';

ALTER TABLE hr_tasks ADD COLUMN IF NOT EXISTS task_key text NOT NULL DEFAULT '';
ALTER TABLE hr_tasks ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'Medium';
ALTER TABLE hr_tasks ADD COLUMN IF NOT EXISTS task_type text NOT NULL DEFAULT 'Project Task';
ALTER TABLE hr_tasks ADD COLUMN IF NOT EXISTS report_to integer REFERENCES "Employees"("Id");
ALTER TABLE hr_tasks ADD COLUMN IF NOT EXISTS acceptance text NOT NULL DEFAULT 'Pending';
ALTER TABLE hr_tasks ADD COLUMN IF NOT EXISTS assigned_at timestamptz;
ALTER TABLE hr_tasks ADD COLUMN IF NOT EXISTS is_frozen boolean NOT NULL DEFAULT false;

UPDATE hr_tasks t SET task_key = p.code || '-' || t.id
FROM hr_projects p WHERE p.id = t.project_id AND t.task_key = '';
UPDATE hr_tasks SET report_to = created_by WHERE report_to IS NULL;
UPDATE hr_tasks SET assigned_at = created_at WHERE assigned_at IS NULL;
UPDATE hr_tasks SET status = 'To Do' WHERE status = 'Pending';

ALTER TABLE hr_tasks DROP CONSTRAINT IF EXISTS hr_tasks_status_check;
ALTER TABLE hr_tasks ADD CONSTRAINT hr_tasks_status_check
  CHECK (status IN ('To Do', 'In Progress', 'In Review', 'Done', 'Re-Develop', 'Cancel'));
ALTER TABLE hr_tasks DROP CONSTRAINT IF EXISTS hr_tasks_priority_check;
ALTER TABLE hr_tasks ADD CONSTRAINT hr_tasks_priority_check
  CHECK (priority IN ('Low', 'Medium', 'High'));
ALTER TABLE hr_tasks DROP CONSTRAINT IF EXISTS hr_tasks_acceptance_check;
ALTER TABLE hr_tasks ADD CONSTRAINT hr_tasks_acceptance_check
  CHECK (acceptance IN ('Pending', 'Accepted', 'Rejected'));

CREATE INDEX IF NOT EXISTS hr_tasks_created_by ON hr_tasks (created_by, status);
CREATE INDEX IF NOT EXISTS hr_tasks_report_to ON hr_tasks (report_to, status);

COMMIT;
