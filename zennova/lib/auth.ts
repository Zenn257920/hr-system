import { SignJWT, jwtVerify } from 'jose';
import { requireSecret } from './db';
import { AppError } from './errors';
import type { Role } from './enums';

export interface TokenUser {
  id: number;
  role: Role;
}

const ISSUER = 'HrApi';
const AUDIENCE = 'HrWeb';
const EXPIRE_HOURS = 12;

function key(): Uint8Array {
  return new TextEncoder().encode(requireSecret('JWT_SECRET'));
}

/** HS256 JWT, 12h expiry — same claims the .NET JwtTokenService issued. */
export async function createToken(employee: {
  id: number;
  fullName: string;
  email: string;
  role: Role;
}): Promise<{ token: string; expiresAtUtc: string }> {
  const expires = new Date(Date.now() + EXPIRE_HOURS * 60 * 60 * 1000);
  const token = await new SignJWT({
    name: employee.fullName,
    email: employee.email,
    role: employee.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(employee.id))
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key());
  return { token, expiresAtUtc: expires.toISOString() };
}

/**
 * Reads the logged-in employee from the Bearer token.
 * Pass a role to require it (403 when the token has the other role).
 */
export async function requireUser(req: Request, role?: Role): Promise<TokenUser> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw AppError.unauthorized('Your session is invalid. Please log in again.');

  let payload;
  try {
    ({ payload } = await jwtVerify(token, key(), { issuer: ISSUER, audience: AUDIENCE }));
  } catch {
    throw AppError.unauthorized('Your session is invalid. Please log in again.');
  }

  const id = Number(payload.sub);
  const userRole = payload.role as Role;
  if (!Number.isInteger(id) || (userRole !== 'Admin' && userRole !== 'Employee')) {
    throw AppError.unauthorized('Your session is invalid. Please log in again.');
  }
  if (role && userRole !== role) throw AppError.forbidden();
  return { id, role: userRole };
}
