import { isDateOnly, yangonToday } from './time';
import bcrypt from 'bcryptjs';
import { db } from './db';
import { ROLES, enumValue } from './enums';
import { AppError } from './errors';
import { toDepartment, toEmployee, toShift } from './mappers';

const WITH_RELATIONS = `
  SELECT e.*,e."Joined"::text AS joined,e."Ended"::text AS ended, d."Name" AS "DepartmentName", s."Name" AS "ShiftName"
  FROM "Employees" e
  LEFT JOIN "Departments" d ON d."Id" = e."DepartmentId"
  LEFT JOIN "Shifts" s ON s."Id" = e."ShiftId"`;

async function findEmployee(id: number) {
  const rows = await db().query(`${WITH_RELATIONS} WHERE e."Id" = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Employee');
  return rows[0];
}

async function ensureDepartmentAndShiftExist(departmentId: number | null, shiftId: number | null) {
  const sql = db();
  if (departmentId !== null) {
    const rows = await sql`SELECT 1 FROM "Departments" WHERE "Id" = ${departmentId}`;
    if (!rows[0]) throw AppError.badRequest('Selected department does not exist.');
  }
  if (shiftId !== null) {
    const rows = await sql`SELECT 1 FROM "Shifts" WHERE "Id" = ${shiftId}`;
    if (!rows[0]) throw AppError.badRequest('Selected shift does not exist.');
  }
}

export async function listEmployees(filters: {
  search?: string | null;
  departmentId?: string | null;
  isActive?: string | null;
}) {
  const sql = db();
  const search = filters.search?.trim().toLowerCase() || null;
  const departmentId = filters.departmentId ? Number(filters.departmentId) : null;
  const isActive = filters.isActive === 'true' ? true : filters.isActive === 'false' ? false : null;
  const rows = await sql.query(
    `${WITH_RELATIONS}
     WHERE ($1::text IS NULL OR lower(e."FullName") LIKE '%' || $1 || '%' OR e."Email" LIKE '%' || $1 || '%')
       AND ($2::int IS NULL OR e."DepartmentId" = $2)
       AND ($3::boolean IS NULL OR e."IsActive" = $3)
     ORDER BY e."FullName"`,
    [search, departmentId, isActive],
  );
  return rows.map(toEmployee);
}

export async function getEmployee(id: number) {
  return toEmployee(await findEmployee(id));
}

export interface EmployeeInput {
  joined?: string;
  ended?: string;
  fullName: string;
  role: unknown;
  position: string;
  departmentId: number | null;
  shiftId: number | null;
  isTeamLeader?: boolean;
}

function dates(input: EmployeeInput) {
  if (
    (input.joined && !isDateOnly(input.joined)) ||
    (input.ended && (!isDateOnly(input.ended) || input.ended < (input.joined || '')))
  )
    throw AppError.badRequest('Invalid employment dates.');
}
function roleValue(role: unknown): number {
  if (role === undefined || role === null) return 1; // Employee (DTO default)
  const value = enumValue(ROLES, role);
  if (value === undefined) throw AppError.badRequest('Role is not valid.');
  return value;
}

export async function createEmployee(
  input: EmployeeInput & { email: string; tempPassword: string },
) {
  const sql = db();
  dates(input);
  const email = input.email.trim().toLowerCase();
  const existing = await sql`SELECT 1 FROM "Employees" WHERE "Email" = ${email}`;
  if (existing[0]) throw AppError.conflict('An account with this email already exists.');
  await ensureDepartmentAndShiftExist(input.departmentId, input.shiftId);

  const hash = await bcrypt.hash(input.tempPassword, 11);
  const rows = await sql`
    INSERT INTO "Employees"
      ("Joined","Ended","FullName", "Email", "PasswordHash", "Role", "Position",
       "DepartmentId", "ShiftId", "IsActive", "CreatedAtUtc", is_team_leader)
    VALUES (${input.joined || yangonToday()},${input.ended || null},${input.fullName.trim()}, ${email}, ${hash}, ${roleValue(input.role)},
            ${input.position.trim()}, ${input.departmentId}, ${input.shiftId},
            true, now(), ${input.isTeamLeader === true && roleValue(input.role) === 1})
    RETURNING "Id"`;
  return getEmployee(rows[0].Id as number);
}

export async function updateEmployee(id: number, input: EmployeeInput & { isActive: boolean }) {
  await ensureDepartmentAndShiftExist(input.departmentId, input.shiftId);
  dates(input);
  const previous = await findEmployee(id);
  await db()`
    UPDATE "Employees" SET
      "Version"="Version"+CASE WHEN "Role"<>${roleValue(input.role)} OR "IsActive"<>${input.isActive} THEN 1 ELSE 0 END,
 "Joined"=${input.joined || previous.joined},"Ended"=${input.ended || (!input.isActive ? previous.ended || yangonToday() : null)},
 "FullName" = ${input.fullName.trim()},
      "Role" = ${roleValue(input.role)},
      "Position" = ${input.position.trim()},
      "DepartmentId" = ${input.departmentId},
      "ShiftId" = ${input.shiftId},
      is_team_leader = ${input.isTeamLeader === true && roleValue(input.role) === 1},
      "IsActive" = ${input.isActive}
    WHERE "Id" = ${id}`;
  return getEmployee(id);
}

export async function deactivateEmployee(id: number) {
  // Deactivate instead of delete so attendance history stays intact.
  await findEmployee(id);
  await db()`UPDATE "Employees" SET "IsActive" = false,"Version"="Version"+1,"Ended"=coalesce("Ended",${yangonToday()}) WHERE "Id" = ${id}`;
}

export async function listDepartments() {
  const rows = await db()`SELECT * FROM "Departments" ORDER BY "Name"`;
  return rows.map(toDepartment);
}

export async function listShifts() {
  const rows = await db()`SELECT * FROM "Shifts" ORDER BY "StartTime"`;
  return rows.map(toShift);
}
