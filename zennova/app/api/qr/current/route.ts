import { policy } from '@/lib/policy';
import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';
import { createQrToken } from '@/lib/qr';

export const OPTIONS = preflight;
// Office screen: Admin or dedicated Display (kiosk) account only.
export const GET = handler(async (req) => {
  await requireUser(req, ['Admin', 'Display']);
  return json(req, createQrToken((await policy()).qrSeconds));
});
