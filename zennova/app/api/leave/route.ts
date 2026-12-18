import { requireUser } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { handler, json, optionalString, preflight, readBody, requiredString } from '@/lib/http';
import { createLeave, getAllLeave } from '@/lib/leave';
import { isDateOnly } from '@/lib/time';

export const OPTIONS = preflight;

export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const body = await readBody(req);
  const startDate = requiredString(body, 'startDate');
  const endDate = requiredString(body, 'endDate');
  if (!isDateOnly(startDate) || !isDateOnly(endDate)) {
    throw AppError.badRequest('startDate and endDate must be yyyy-MM-dd.');
  }
  const created = await createLeave(user.id, {
    startDate,
    endDate,
    type: body.type,
    half: optionalString(body, 'half', 2),
    reason: optionalString(body, 'reason', 500),
  });
  return json(req, created, 201);
});

export const GET = handler(async (req) => {
  await requireUser(req, 'Admin');
  const status = new URL(req.url).searchParams.get('status');
  return json(req, await getAllLeave(status));
});
