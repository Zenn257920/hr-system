import { login } from '@/lib/account';
import { handler, json, preflight, readBody, requiredString } from '@/lib/http';

export const OPTIONS = preflight;
export const POST = handler(async (req) => {
  const body = await readBody(req);
  const email = requiredString(body, 'email', { email: true });
  const password = requiredString(body, 'password');
  return json(req, await login(email, password));
});
