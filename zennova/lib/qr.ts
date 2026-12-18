import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { requireSecret } from './db';
import { AppError } from './errors';

/**
 * The office QR contains a short-lived HMAC-signed token — identical format
 * to HrApi/Services/QrTokenService.cs: base64url("<expiryUnix>.<nonce>")
 * + "." + base64url(HMAC-SHA256(payload)).
 */
export const QR_LIFETIME_SECONDS = 30;

function sign(payload: string): Buffer {
  return createHmac('sha256', requireSecret('QR_SECRET')).update(payload).digest();
}

export function createQrToken(seconds = QR_LIFETIME_SECONDS): {
  token: string;
  expiresAtUtc: string;
  expiresInSeconds: number;
} {
  const expires = new Date(Date.now() + seconds * 1000);
  const payload = `${Math.floor(expires.getTime() / 1000)}.${randomUUID().replaceAll('-', '')}`;
  const token = `${Buffer.from(payload).toString('base64url')}.${sign(payload).toString('base64url')}`;
  return { token, expiresAtUtc: expires.toISOString(), expiresInSeconds: seconds };
}

export function validateQrToken(token: string) {
  const invalid = () =>
    AppError.badRequest('This QR code is not valid. Please scan the office screen again.');

  const parts = token.split('.');
  if (parts.length !== 2) throw invalid();

  let payload: string;
  let signature: Buffer;
  try {
    payload = Buffer.from(parts[0], 'base64url').toString('utf8');
    signature = Buffer.from(parts[1], 'base64url');
  } catch {
    throw invalid();
  }

  const expected = sign(payload);
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) {
    throw invalid();
  }

  const expiryUnix = Number(payload.split('.')[0]);
  if (!Number.isFinite(expiryUnix) || expiryUnix * 1000 <= Date.now()) {
    throw AppError.badRequest('This QR code has expired. Please scan the office screen again.');
  }
  const nonce = payload.split('.')[1];
  if (!/^[0-9a-f]{32}$/i.test(nonce)) throw invalid();
  return { nonce, expires: new Date(expiryUnix * 1000).toISOString() };
}
