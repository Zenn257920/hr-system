import { policy } from '@/lib/policy';
import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';
import { createQrToken } from '@/lib/qr';

export const OPTIONS = preflight;
// Office screen stays logged in as Admin; employees can never mint a token.
export const GET = handler(async (req) => {
  await requireUser(req, 'Admin');
  return json(req, createQrToken((await policy()).qrSeconds));
});
