import { after } from 'next/server';
import { handler, readBody, requiredString, noContent } from '@/lib/http';
import { limit } from '@/lib/session';
import { forgot, reset } from '@/lib/recovery';
export const POST = handler(async (req) => {
  const body = await readBody(req);
  if (body.token !== undefined)
    await reset(requiredString(body, 'token'), requiredString(body, 'newPassword', { min: 8 }));
  else {
    const email = requiredString(body, 'email', { email: true, max: 254 }).trim().toLowerCase();
    await limit('forgot:' + email, 3);
    after(async () => {
      try {
        await forgot(email);
      } catch {
        console.error('Password recovery delivery failed');
      }
    });
  }
  return noContent(req);
});
