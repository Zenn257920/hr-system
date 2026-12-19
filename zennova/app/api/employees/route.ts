import { requireUser } from '@/lib/auth';
import { createEmployee, listEmployees } from '@/lib/employees';
import {
  handler,
  json,
  optionalId,
  optionalString,
  preflight,
  readBody,
  requiredString,
} from '@/lib/http';

export const OPTIONS = preflight;

export const GET = handler(async (req) => {
  await requireUser(req, 'Admin');
  const q = new URL(req.url).searchParams;
  return json(
    req,
    await listEmployees({
      search: q.get('search'),
      departmentId: q.get('departmentId'),
      isActive: q.get('isActive'),
    }),
  );
});

export const POST = handler(async (req) => {
  await requireUser(req, 'Admin');
  const body = await readBody(req);
  const created = await createEmployee({
    joined: optionalString(body, 'joined', 10),
    ended: optionalString(body, 'ended', 10),
    fullName: requiredString(body, 'fullName', { max: 120 }),
    email: requiredString(body, 'email', { email: true }),
    tempPassword: requiredString(body, 'tempPassword', { min: 8 }),
    role: body.role,
    position: optionalString(body, 'position', 120),
    departmentId: optionalId(body, 'departmentId'),
    shiftId: optionalId(body, 'shiftId'),
    isTeamLeader: body.isTeamLeader === true,
  });
  return json(req, created, 201);
});
