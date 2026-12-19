-- Task + Project Timesheet: projects, assigned tasks, daily hour logs.
-- Backward-compatible: new tables only, no existing data touched.
-- Apply BEFORE deploying code that uses Projects/Tasks/Timesheet.
BEGIN;
CREATE TABLE IF NOT EXISTS hr_projects (
  id serial PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Archived')),
  created_by integer REFERENCES "Employees"("Id"),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hr_tasks (
  id serial PRIMARY KEY,
  project_id integer NOT NULL REFERENCES hr_projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  assignee integer NOT NULL REFERENCES "Employees"("Id"),
  created_by integer REFERENCES "Employees"("Id"),
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Done')),
  deadline date,
  estimated_hours numeric(7,2) NOT NULL DEFAULT 0 CHECK (estimated_hours >= 0),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hr_time_logs (
  id serial PRIMARY KEY,
  task_id integer NOT NULL REFERENCES hr_tasks(id) ON DELETE CASCADE,
  employee integer NOT NULL REFERENCES "Employees"("Id"),
  work_date date NOT NULL,
  hours numeric(5,2) NOT NULL CHECK (hours > 0 AND hours <= 24),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, employee, work_date)
);
CREATE INDEX IF NOT EXISTS hr_tasks_assignee ON hr_tasks (assignee, status);
CREATE INDEX IF NOT EXISTS hr_tasks_project ON hr_tasks (project_id, status);
CREATE INDEX IF NOT EXISTS hr_time_logs_date ON hr_time_logs (work_date);
CREATE INDEX IF NOT EXISTS hr_time_logs_employee ON hr_time_logs (employee, work_date);
COMMIT;
