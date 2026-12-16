import { requireUser } from '@/lib/auth';
import { deactivateEmployee, getEmployee, updateEmployee } from '@/lib/employees';
import {
  handler, json, noContent, optionalId, optionalString, pathId, preflight,
  readBody, requiredString,
} from '@/lib/http';

export const OPTIONS = preflight;
type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (req, ctx: Ctx) => {
  await requireUser(req, 'Admin');
  return json(req, await getEmployee(pathId((await ctx.params).id)));
});

export const PUT = handler(async (req, ctx: Ctx) => {
  await requireUser(req, 'Admin');
  const body = await readBody(req);
  const updated = await updateEmployee(pathId((await ctx.params).id), {
    fullName: requiredString(body, 'fullName', { max: 120 }),
    role: body.role,
    position: optionalString(body, 'position', 120),
    departmentId: optionalId(body, 'departmentId'),
    shiftId: optionalId(body, 'shiftId'),
    isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
  });
  return json(req, updated);
});

export const DELETE = handler(async (req, ctx: Ctx) => {
  await requireUser(req, 'Admin');
  await deactivateEmployee(pathId((await ctx.params).id));
  return noContent(req);
});
