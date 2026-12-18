import bcrypt from 'bcryptjs';
import { beginSession } from './session';
import { db } from './db';
import { AppError } from './errors';
import { toCurrentUser } from './mappers';

const EMPLOYEE_WITH_DEPARTMENT = `
  SELECT e.*, d."Name" AS "DepartmentName"
  FROM "Employees" e
  LEFT JOIN "Departments" d ON d."Id" = e."DepartmentId"`;

export async function login(email: string, password: string) {
  const sql = db();
  const rows = await sql.query(`${EMPLOYEE_WITH_DEPARTMENT} WHERE e."Email" = $1`, [
    email.trim().toLowerCase(),
  ]);
  const employee = rows[0];

  // Same message for unknown email and wrong password, so the API
  // never reveals which accounts exist.
  if (
    !employee ||
    !employee.IsActive ||
    !(await bcrypt.compare(password, employee.PasswordHash as string))
  ) {
    throw AppError.unauthorized('Email or password is incorrect.');
  }

  return beginSession(employee);
}

export async function getMe(employeeId: number) {
  const sql = db();
  const rows = await sql.query(`${EMPLOYEE_WITH_DEPARTMENT} WHERE e."Id" = $1`, [employeeId]);
  if (!rows[0]) throw AppError.notFound('Account');
  return toCurrentUser(rows[0]);
}

export async function changePassword(
  employeeId: number,
  currentPassword: string,
  newPassword: string,
) {
  const sql = db();
  const rows = await sql`SELECT "PasswordHash" FROM "Employees" WHERE "Id" = ${employeeId}`;
  if (!rows[0]) throw AppError.notFound('Account');
  if (!(await bcrypt.compare(currentPassword, rows[0].PasswordHash as string))) {
    throw AppError.badRequest('Current password is incorrect.');
  }
  const hash = await bcrypt.hash(newPassword, 11);
  const changed =
    await sql`UPDATE "Employees" SET "PasswordHash" = ${hash},"Version"="Version"+1,"ResetDigest"=NULL WHERE "Id" = ${employeeId} AND "PasswordHash"=${rows[0].PasswordHash} RETURNING "Id"`;
  if (!changed.length) throw AppError.conflict('Your password has already changed.');
}
