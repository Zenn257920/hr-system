import { handler } from '@/lib/http';
import { resume } from '@/lib/session';
export const POST = handler((req) => resume(req, false));
