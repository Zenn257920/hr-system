import { db } from './db';
import { defaults, type Policy } from './schedule';
export async function policy(): Promise<Policy> {
  const [r] = await db()`SELECT policy FROM hr_settings`;
  return { ...defaults, ...r.policy };
}
export const scheduleFields = `e."Id",e."FullName",e."IsActive",e."Role",d."Name" AS "DepartmentName",
 coalesce(e."Joined",(e."CreatedAtUtc" at time zone $1)::date)::text as joined,e."Ended"::text as ended,
 s."Days" as days,s."StartTime"::text as start,s."EndTime"::text as finish,s."GraceMinutes" as grace,s."CutoffMinutes" as cutoff
 FROM "Employees" e LEFT JOIN "Departments" d ON d."Id"=e."DepartmentId" LEFT JOIN "Shifts" s ON s."Id"=e."ShiftId"`;
