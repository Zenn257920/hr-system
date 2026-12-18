import { correct } from '@/lib/attendance';
import { requireUser } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import {
  handler, json, pathId, preflight, readBody, requiredString,
} from '@/lib/http';

export const OPTIONS = preflight;
type Ctx = { params: Promise<{ id: string }> };

function optionalTimestamp(body: Record<string, unknown>, field: string) {
  const value = body[field];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw AppError.badRequest(`${field} must be an ISO timestamp.`);
  }
  return value;
}

export const PATCH = handler(async (req, ctx: Ctx) => {
  const user = await requireUser(req, 'Admin');
  const body = await readBody(req);
  const updated = await correct(user.id, pathId((await ctx.params).id), {
    checkInUtc: optionalTimestamp(body, 'checkInUtc'),
    checkOutUtc: optionalTimestamp(body, 'checkOutUtc'),
    status: body.status,
    reason: requiredString(body, 'reason', { max: 300 }),
  });
  return json(req, updated);
});
