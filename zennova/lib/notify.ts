import { after } from 'next/server';
import { db } from './db';
// Delivery adapter. Recipient mapping stays in the configured company gateway.
export function notifyLeave(employeeId: number, status: string, requestId: number) {
  const { NOTIFY_WEBHOOK, NOTIFY_KEY } = process.env;
  if (!NOTIFY_WEBHOOK?.startsWith('https://') || !NOTIFY_KEY) return;
  after(async () => {
    try {
      const [r] =
        await db()`SELECT "NotifyEmail" AS email,"NotifyTelegram" AS telegram FROM "Employees" WHERE "Id"=${employeeId} AND "IsActive"`;
      if (!r?.email && !r?.telegram) return;
      const response = await fetch(NOTIFY_WEBHOOK, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + NOTIFY_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'leave.reviewed',
          requestId,
          employeeId,
          status,
          email: r.email,
          telegram: r.telegram,
        }),
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
      });
      if (!response.ok) throw Error();
    } catch {
      console.error('Leave notification delivery failed');
    }
  });
}
