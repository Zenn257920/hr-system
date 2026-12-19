import { AppError } from './errors';

/** CORS: CORS_ORIGIN env (comma-separated) plus local dev, always. */
function allowedOrigins(): string[] {
  const fromEnv = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return fromEnv;
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  if (!origin || !allowedOrigins().includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    Vary: 'Origin',
  };
}

export function json(req: Request, data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { ...corsHeaders(req), 'Cache-Control': 'private,no-store' },
  });
}

export function noContent(req: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

/** OPTIONS preflight handler — export as `OPTIONS` from every route. */
export function preflight(req: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

function problem(req: Request, status: number, title: string, detail: string): Response {
  // RFC 7807 ProblemDetails, same shape as the .NET ApiExceptionHandler.
  return Response.json(
    { title, status, detail, instance: new URL(req.url).pathname },
    { status, headers: corsHeaders(req) },
  );
}

/**
 * Wraps a route handler: AppError -> ProblemDetails, anything else -> 500.
 * No try/catch in route files (mirrors the .NET global exception handler).
 */
export function handler<Ctx>(
  fn: (req: Request, ctx: Ctx) => Promise<Response>,
): (req: Request, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (error) {
      if (error instanceof AppError) {
        return problem(req, error.status, error.title, error.message);
      }
      console.error(
        'Unhandled error on',
        new URL(req.url).pathname,
        (error as { code?: string }).code,
      );
      return problem(req, 500, 'Server Error', 'Something went wrong. Please try again.');
    }
  };
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    if (
      Number(req.headers.get('content-length')) > 100000 ||
      !req.headers.get('content-type')?.toLowerCase().startsWith('application/json')
    )
      throw Error();
    const body = (await req.json()) as unknown;
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {
    // fall through to the validation error below
  }
  throw AppError.badRequest('Request body must be a JSON object.');
}

// --- Small validators mirroring the DTO DataAnnotations --------------------

export function requiredString(
  body: Record<string, unknown>,
  field: string,
  opts: { min?: number; max?: number; email?: boolean } = {},
): string {
  const value = body[field];
  if (typeof value !== 'string' || value.trim() === '') {
    throw AppError.badRequest(`${field} is required.`);
  }
  if (opts.min && value.length < opts.min) {
    throw AppError.badRequest(`${field} must be at least ${opts.min} characters.`);
  }
  if (opts.max && value.length > opts.max) {
    throw AppError.badRequest(`${field} must be at most ${opts.max} characters.`);
  }
  if (opts.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw AppError.badRequest(`${field} must be a valid email address.`);
  }
  if (['newPassword', 'tempPassword'].includes(field) && Buffer.byteLength(value) > 72)
    throw AppError.badRequest('Password exceeds 72 UTF-8 bytes.');
  return value;
}

export function optionalString(body: Record<string, unknown>, field: string, max = 500): string {
  const value = body[field];
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) {
    throw AppError.badRequest(`${field} must be a string of at most ${max} characters.`);
  }
  return value;
}

export function optionalId(body: Record<string, unknown>, field: string): number | null {
  const value = body[field];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw AppError.badRequest(`${field} must be an integer or null.`);
  }
  return value;
}

export function pathId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw AppError.notFound('Resource');
  return id;
}
