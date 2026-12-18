import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

let client: NeonQueryFunction<false, false> | undefined;

/** Single Neon client for the whole API. Fails fast when misconfigured. */
export function db() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set.');
    client = neon(url);
  }
  return client;
}

/** Required secret env var; production must never fall back to a dev default. */
export function requireSecret(name: 'JWT_SECRET' | 'QR_SECRET'): string {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${name} is not set.`);
  }
  return `dev-only-${name.toLowerCase()}-change-me-in-production`;
}
