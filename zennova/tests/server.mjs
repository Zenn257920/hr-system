import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import bcrypt from 'bcryptjs';
import { spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
const pg = new PGlite();
for (const f of [
  'tests/base.sql',
  'migrations/001_hr.sql',
  'migrations/002_display_role.sql',
  'migrations/003_timesheet.sql',
])
  await pg.exec(readFileSync(f, 'utf8'));
await pg.exec(`UPDATE hr_settings SET policy='{"days":[0,1,2,3,4,5,6]}';
INSERT INTO "Employees" ("FullName","Email","Role","Position","DepartmentId","ShiftId","PasswordHash","IsActive","CreatedAtUtc")
 SELECT n,n||'@example.test',i,'Designer',1,1,'${bcrypt.hashSync('TestPassword!', 5)}',true,now()-interval '90 days' FROM (VALUES('May',0),('Lin',1),('Min',1)) t(n,i);
UPDATE "Employees" SET "Email"=lower("Email");
INSERT INTO "AttendanceRecords" ("EmployeeId","WorkDate","CheckInUtc","Status","UpdatedAtUtc") SELECT 2,(now() AT TIME ZONE 'Asia/Yangon')::date-i,now()-i*interval '1 day',i%2,now() FROM generate_series(0,6) i;`);
await pg.query(
  `UPDATE "Employees" SET "ResetDigest"=$1,"ResetUntil"=now()+interval '20 minutes' WHERE "Id"=3`,
  [createHash('sha256').update('a'.repeat(64)).digest('hex')],
);
// Emulate Neon's raw HTTP transport against in-memory PostgreSQL. No real credentials.
let stop = () => {};
const server = createServer(async (req, res) => {
  try {
    if (req.url === '/finish') {
      res.end('ok');
      stop();
      return;
    }
    let body = '';
    for await (const c of req) body += c;
    const { queries, ...one } = JSON.parse(body);
    async function run(tx, q) {
      const r = await tx.query(q.query, q.params, {
        rowMode: 'array',
        parsers: { 1082: String, 1184: String, 1083: String, 1114: String },
      });
      return {
        ...r,
        fields: r.fields.map((f) => ({ ...f, dataTypeID: f.dataTypeID ?? f.dataTypeId })),
        rows: r.rows.map((row) =>
          row.map((v, i) =>
            v === null
              ? null
              : typeof v === 'boolean'
                ? v
                  ? 't'
                  : 'f'
                : typeof v === 'object'
                  ? Array.isArray(v)
                    ? '{' + v.join(',') + '}'
                    : JSON.stringify(v)
                  : String(v),
          ),
        ),
      };
    }
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify(
        queries
          ? {
              results: await pg.transaction(async (tx) => {
                const results = [];
                for (const q of queries) results.push(await run(tx, q));
                return results;
              }),
            }
          : await run(pg, one),
      ),
    );
  } catch (e) {
    console.error(e.message);
    res.writeHead(400);
    res.end(JSON.stringify({ message: e.message, code: e.code }));
  }
});
server.listen(4174, '127.0.0.1', () => {
  const child = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '4173'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        DATABASE_URL: 'postgres://test:test@hr-test.invalid/db',
        JWT_SECRET: randomBytes(32).toString('hex'),
        QR_SECRET: randomBytes(32).toString('hex'),
        RESET_WEBHOOK: '',
        NOTIFY_WEBHOOK: '',
        NEXT_TELEMETRY_DISABLED: '1',
      },
    },
  );
  stop = () => child.kill();
  child.on('exit', () => server.close());
  process.on('SIGINT', () => child.kill());
});
