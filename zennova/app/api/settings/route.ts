import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { handler, json, readBody, requiredString } from '@/lib/http';
import { AppError } from '@/lib/errors';
import { policy } from '@/lib/policy';
import type { Policy } from '@/lib/schedule';
import { isDateOnly } from '@/lib/time';
import { LEAVE_TYPES } from '@/lib/enums';
const integer = (x: unknown, min = 0, max = 1440) =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
const days = (d: unknown) =>
  Array.isArray(d) && d.length > 0 && d.length <= 7 && d.every((v) => integer(v, 0, 6));
const validText = (s: unknown) => typeof s === 'string' && s.trim().length > 0 && s.length <= 100;
export const GET = handler(async (req) => {
  const user = await requireUser(req),
    p = await policy();
  if (user.role !== 'Admin') return json(req, { allowances: p.allowances, gps: p.gps });
  const sql = db();
  const logs = await sql`SELECT * FROM hr_changes ORDER BY id DESC LIMIT 100`;
  const audit = await sql`SELECT * FROM "AuditLogs" ORDER BY "CreatedAtUtc" DESC LIMIT 100`;
  return json(req, { policy: p, logs, audit });
});
export const PUT = handler(async (req) => {
  const user = await requireUser(req, 'Admin'),
    body = await readBody(req);
  const sql = db();
  const invalid = AppError.badRequest(
    'Check working days, time limits, holidays, leave types and office coordinates.',
  );
  const kind = body.kind === 'shift' ? 'shift' : 'policy';
  let query;
  if (kind === 'shift') {
    const name = requiredString(body, 'name', { max: 80 });
    const { start, end, grace, cutoff, id } = body;
    if (
      ![start, end].every((v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) ||
      start === end ||
      !integer(grace) ||
      (cutoff !== null && !integer(cutoff)) ||
      (body.days !== null && !days(body.days)) ||
      (id != null && !integer(id, 1, 2147483647))
    )
      throw invalid;
    query = id
      ? sql`UPDATE "Shifts" SET "Name"=${name},"StartTime"=${start},"EndTime"=${end},"GraceMinutes"=${grace},"Days"=${body.days},"CutoffMinutes"=${cutoff} WHERE "Id"=${id}`
      : sql`INSERT INTO "Shifts" ("Name","StartTime","EndTime","GraceMinutes","Days","CutoffMinutes") VALUES(${name},${start},${end},${grace},${body.days},${cutoff})`;
  } else {
    const p = body as unknown as Policy;
    if (
      !validText(p.company) ||
      typeof p.logo !== 'string' ||
      (p.logo && (p.logo.startsWith('//') || !/^\/[\w/-]+\.(png|jpg|webp)$/.test(p.logo))) ||
      !days(p.days) ||
      !integer(p.qrSeconds, 10, 90) ||
      (p.cutoff !== null && !integer(p.cutoff)) ||
      !p.holidays ||
      typeof p.holidays !== 'object' ||
      Array.isArray(p.holidays) ||
      Object.entries(p.holidays).some(([d, n]) => !isDateOnly(d) || !validText(n)) ||
      !p.allowances ||
      !LEAVE_TYPES.every((t) => Object.hasOwn(p.allowances, t)) ||
      Object.entries(p.allowances).some(
        ([k, n]) =>
          !validText(k) || (n !== null && (!integer(n * 2, 0, 20000) || typeof n !== 'number')),
      ) ||
      typeof p.gps !== 'boolean' ||
      !Array.isArray(p.offices) ||
      (p.gps && !p.offices.length) ||
      p.offices.some(
        (o) =>
          !o ||
          !validText(o.name) ||
          !Number.isFinite(o.lat) ||
          Math.abs(o.lat) > 90 ||
          !Number.isFinite(o.lng) ||
          Math.abs(o.lng) > 180 ||
          !integer(o.radius, 1, 100000),
      )
    )
      throw invalid;
    query = sql`UPDATE hr_settings SET policy=${JSON.stringify(p)}::jsonb`;
  }
  await sql.transaction([
    query,
    sql`INSERT INTO hr_changes(actor,kind,details) VALUES(${user.id},${kind},${JSON.stringify(body)}::jsonb)`,
  ]);
  return json(req, { saved: true });
});
