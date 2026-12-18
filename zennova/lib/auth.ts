import { randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { db, requireSecret } from './db';
import { AppError } from './errors';
import { ROLES, roleAllowed, type Role } from './enums';

export interface TokenUser {
  id: number;
  role: Role;
}

const ISSUER = 'HrApi';
const AUDIENCE = 'HrWeb';
const ACCESS_SECONDS = 15 * 60;

function key(): Uint8Array {
  return new TextEncoder().encode(requireSecret('JWT_SECRET'));
}

export async function createToken(
  employee: {
    id: number;
    fullName: string;
    email: string;
    role: Role;
  },
  sid: string,
): Promise<{ token: string; expiresAtUtc: string }> {
  const expires = new Date(Date.now() + ACCESS_SECONDS * 1000);
  const token = await new SignJWT({
    sid,
    role: employee.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(employee.id))
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key());
  return { token, expiresAtUtc: expires.toISOString() };
}

/**
 * Reads the logged-in employee from the Bearer token.
 * Pass a role to require it (403 when the token has the other role).
 */
export async function requireUser(req: Request, role?: Role | Role[], allowDisplay = false): Promise<TokenUser> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw AppError.unauthorized('Your session is invalid. Please log in again.');

  let payload;
  try {
    ({ payload } = await jwtVerify(token, key(), {
      algorithms: ['HS256'],
      requiredClaims: ['exp', 'sid'],
      issuer: ISSUER,
      audience: AUDIENCE,
    }));
  } catch {
    throw AppError.unauthorized('Your session is invalid. Please log in again.');
  }

  const id = Number(payload.sub);
  const userRole = payload.role as Role;
  if (!Number.isInteger(id) || !ROLES.includes(userRole)) {
    throw AppError.unauthorized('Your session is invalid. Please log in again.');
  }
  const [active] = await db()`SELECT 1 FROM hr_sessions h JOIN "Employees" e ON e."Id"=h.employee
    WHERE h.id=${payload.sid as string}::uuid AND h.employee=${id} AND h.expires>now()
    AND e."Version"=h.version AND e."IsActive" AND e."Role"=${ROLES.indexOf(userRole)}`;
  if (!active) throw AppError.unauthorized('Session expired. Please sign in again.');
  if (!roleAllowed(userRole, role, allowDisplay)) throw AppError.forbidden();
  return { id, role: userRole };
}
