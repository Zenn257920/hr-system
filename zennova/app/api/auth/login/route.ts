import { limit, sameOrigin } from '@/lib/session';
import { login } from '@/lib/account';
import { handler, preflight, readBody, requiredString } from '@/lib/http';

export const OPTIONS = preflight;
export const POST = handler(async (req) => {
  const body = await readBody(req);
  const email = requiredString(body, 'email', { email: true, max: 254 });
  const password = requiredString(body, 'password');
  sameOrigin(req);
  await limit('login:' + email.trim().toLowerCase(), 12);
  return login(email, password);
});
