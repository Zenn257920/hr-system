import { changePassword } from '@/lib/account';
import { requireUser } from '@/lib/auth';
import { handler, noContent, preflight, readBody, requiredString } from '@/lib/http';

export const OPTIONS = preflight;
export const POST = handler(async (req) => {
  const user = await requireUser(req, undefined, true);
  const body = await readBody(req);
  const currentPassword = requiredString(body, 'currentPassword');
  const newPassword = requiredString(body, 'newPassword', { min: 8 });
  await changePassword(user.id, currentPassword, newPassword);
  return noContent(req);
});
